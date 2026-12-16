from __future__ import annotations

import hmac
import json
import logging
import time
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from google import genai
from pydantic import ValidationError

from app.config import Settings, load_settings
from app.embeddings import EmbeddingError
from app.index_store import BundleValidationError, LoadedBundle, load_and_validate_bundle
from app.rag_engine import (
    RagEngine,
    UpstreamRateLimitError,
    UpstreamServiceError,
    UpstreamTimeoutError,
    UpstreamValidationError,
    create_live_embedding_provider,
    load_fallback_chunks_for_mock,
)
from app.schemas import ChatErrorDetail, ChatErrorResponse, ChatRequest

MAX_BODY_BYTES = 32 * 1024

logger = logging.getLogger("healthysleep.rag")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(handler)
logger.setLevel(logging.INFO)


@dataclass
class ServiceState:
    settings: Settings
    ready: bool
    readiness_error: str | None
    bundle: LoadedBundle | None
    engine: RagEngine | None
    index_version: str


def _log_event(
    *,
    request_id: str,
    status: int,
    duration_ms: float,
    mode: str,
    index_version: str,
    outcome: str | None = None,
    error_code: str | None = None,
) -> None:
    payload = {
        "requestId": request_id,
        "status": status,
        "durationMs": round(duration_ms, 2),
        "mode": mode,
        "indexVersion": index_version,
        "outcome": outcome,
        "errorCode": error_code,
    }
    logger.info(json.dumps(payload, ensure_ascii=False))


def _error_json(
    *,
    request_id: str,
    status: int,
    code: str,
    message: str,
    retryable: bool,
) -> JSONResponse:
    body = ChatErrorResponse(
        requestId=request_id,
        error=ChatErrorDetail(code=code, message=message, retryable=retryable),  # type: ignore[arg-type]
    )
    return JSONResponse(
        status_code=status,
        content=body.model_dump(),
        headers={"Cache-Control": "no-store"},
    )


def initialize_state(settings: Settings) -> ServiceState:
    if settings.rag_mode == "mock":
        bundle: LoadedBundle | None = None
        if settings.rag_artifact_dir.exists() and (settings.rag_artifact_dir / "manifest.json").exists():
            try:
                bundle = load_and_validate_bundle(settings.rag_artifact_dir)
            except BundleValidationError:
                bundle = None
        mock_chunks = None if bundle else load_fallback_chunks_for_mock(settings)
        engine = RagEngine(settings=settings, bundle=bundle, mock_chunks=mock_chunks)
        return ServiceState(
            settings=settings,
            ready=True,
            readiness_error=None,
            bundle=bundle,
            engine=engine,
            index_version=bundle.manifest.createdAt if bundle else "mock-fixture",
        )

    if not settings.gemini_api_key.strip():
        return ServiceState(
            settings=settings,
            ready=False,
            readiness_error="GEMINI_API_KEY is missing in live mode.",
            bundle=None,
            engine=None,
            index_version="unloaded",
        )

    try:
        bundle = load_and_validate_bundle(
            settings.rag_artifact_dir,
            expected_embedding_model=settings.gemini_embedding_model,
            expected_dim=settings.gemini_embedding_dim,
            expected_doc_format=settings.gemini_embedding_doc_format,
            expected_query_format=settings.gemini_embedding_query_format,
        )
    except BundleValidationError as exc:
        return ServiceState(
            settings=settings,
            ready=False,
            readiness_error=f"Bundle validation failed: {exc}",
            bundle=None,
            engine=None,
            index_version="invalid",
        )

    emb_provider = create_live_embedding_provider(settings)
    client = genai.Client(api_key=settings.gemini_api_key.strip())
    engine = RagEngine(
        settings=settings,
        bundle=bundle,
        embedding_provider=emb_provider,
        genai_client=client,
    )
    return ServiceState(
        settings=settings,
        ready=True,
        readiness_error=None,
        bundle=bundle,
        engine=engine,
        index_version=bundle.manifest.artifacts["index.faiss"].sha256[:12],
    )


def create_app(
    settings_override: Settings | None = None,
    state_override: ServiceState | None = None,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        if state_override is not None:
            app_instance.state.rag = state_override
        else:
            cfg = settings_override or load_settings()
            app_instance.state.rag = initialize_state(cfg)
        yield
        app_instance.state.rag = None

    app = FastAPI(title="HealthySleep RAG Service", version="0.1.0", lifespan=lifespan)

    @app.get("/healthz")
    async def healthz() -> JSONResponse:
        return JSONResponse(status_code=200, content={"status": "ok"})

    @app.get("/readyz")
    async def readyz(request: Request) -> JSONResponse:
        state: ServiceState | None = getattr(request.app.state, "rag", None)
        if state is None:
            return JSONResponse(
                status_code=503,
                content={"status": "not_ready", "reason": "Service state not initialized."},
            )
        if not state.ready:
            return JSONResponse(
                status_code=503,
                content={
                    "status": "not_ready",
                    "mode": state.settings.rag_mode,
                    "reason": state.readiness_error or "Not ready.",
                },
            )
        return JSONResponse(
            status_code=200,
            content={
                "status": "ready",
                "mode": state.settings.rag_mode,
                "indexVersion": state.index_version,
            },
        )

    @app.post("/v1/chat")
    async def chat_endpoint(request: Request) -> JSONResponse:
        started = time.perf_counter()
        request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
        state: ServiceState | None = getattr(request.app.state, "rag", None)
        if state is None:
            return _error_json(
                request_id=request_id,
                status=503,
                code="SERVICE_UNAVAILABLE",
                message="Layanan RAG belum siap.",
                retryable=True,
            )

        expected_token = state.settings.rag_internal_token.strip()
        provided_token = request.headers.get("x-internal-token", "").strip()
        if not expected_token or not hmac.compare_digest(provided_token, expected_token):
            duration_ms = (time.perf_counter() - started) * 1000
            _log_event(
                request_id=request_id,
                status=401,
                duration_ms=duration_ms,
                mode=state.settings.rag_mode,
                index_version=state.index_version,
                error_code="UNAUTHORIZED",
            )
            return _error_json(
                request_id=request_id,
                status=401,
                code="UNAUTHORIZED",
                message="Token internal tidak sah.",
                retryable=False,
            )

        content_type = request.headers.get("content-type", "")
        if "application/json" not in content_type.lower():
            return _error_json(
                request_id=request_id,
                status=415,
                code="UNSUPPORTED_MEDIA_TYPE",
                message="Content-Type harus application/json.",
                retryable=False,
            )

        chunks: list[bytes] = []
        total_bytes = 0
        async for chunk in request.stream():
            total_bytes += len(chunk)
            if total_bytes > MAX_BODY_BYTES:
                return _error_json(
                    request_id=request_id,
                    status=413,
                    code="PAYLOAD_TOO_LARGE",
                    message="Ukuran permintaan melebihi batas 32 KiB.",
                    retryable=False,
                )
            chunks.append(chunk)

        try:
            raw_obj = json.loads(b"".join(chunks).decode("utf-8"))
        except Exception:
            return _error_json(
                request_id=request_id,
                status=400,
                code="INVALID_REQUEST",
                message="Format JSON permintaan tidak valid.",
                retryable=False,
            )

        try:
            chat_req = ChatRequest.model_validate(raw_obj)
        except ValidationError:
            return _error_json(
                request_id=request_id,
                status=400,
                code="INVALID_REQUEST",
                message="Struktur permintaan chat tidak valid.",
                retryable=False,
            )

        if not state.ready or state.engine is None:
            return _error_json(
                request_id=request_id,
                status=503,
                code="SERVICE_UNAVAILABLE",
                message="Indeks atau layanan RAG belum siap.",
                retryable=False,
            )

        try:
            result = state.engine.answer(chat_req.question, chat_req.history, request_id)
            duration_ms = (time.perf_counter() - started) * 1000
            _log_event(
                request_id=request_id,
                status=200,
                duration_ms=duration_ms,
                mode=state.settings.rag_mode,
                index_version=state.index_version,
                outcome=result.outcome,
            )
            return JSONResponse(
                status_code=200,
                content=result.model_dump(exclude_none=True),
                headers={"Cache-Control": "no-store"},
            )
        except UpstreamRateLimitError:
            duration_ms = (time.perf_counter() - started) * 1000
            _log_event(
                request_id=request_id,
                status=429,
                duration_ms=duration_ms,
                mode=state.settings.rag_mode,
                index_version=state.index_version,
                error_code="RATE_LIMITED",
            )
            return _error_json(
                request_id=request_id,
                status=429,
                code="RATE_LIMITED",
                message="Permintaan AI sedang padat. Tunggu sebentar lalu coba lagi.",
                retryable=True,
            )
        except UpstreamTimeoutError:
            duration_ms = (time.perf_counter() - started) * 1000
            _log_event(
                request_id=request_id,
                status=504,
                duration_ms=duration_ms,
                mode=state.settings.rag_mode,
                index_version=state.index_version,
                error_code="TIMEOUT",
            )
            return _error_json(
                request_id=request_id,
                status=504,
                code="TIMEOUT",
                message="Waktu tunggu respons model habis. Silakan coba lagi.",
                retryable=True,
            )
        except UpstreamValidationError:
            duration_ms = (time.perf_counter() - started) * 1000
            _log_event(
                request_id=request_id,
                status=502,
                duration_ms=duration_ms,
                mode=state.settings.rag_mode,
                index_version=state.index_version,
                error_code="INVALID_UPSTREAM_RESPONSE",
            )
            return _error_json(
                request_id=request_id,
                status=502,
                code="INVALID_UPSTREAM_RESPONSE",
                message="Keluaran model gagal validasi sitasi atau aturan keamanan.",
                retryable=True,
            )
        except (EmbeddingError, UpstreamServiceError):
            duration_ms = (time.perf_counter() - started) * 1000
            _log_event(
                request_id=request_id,
                status=503,
                duration_ms=duration_ms,
                mode=state.settings.rag_mode,
                index_version=state.index_version,
                error_code="SERVICE_UNAVAILABLE",
            )
            return _error_json(
                request_id=request_id,
                status=503,
                code="SERVICE_UNAVAILABLE",
                message="Layanan AI sementara tidak dapat diakses. Silakan coba lagi.",
                retryable=True,
            )

    return app


app = create_app()
