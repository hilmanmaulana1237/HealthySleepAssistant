from __future__ import annotations

import json
import logging

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import ServiceState, create_app
from app.rag_engine import (
    RagEngine,
    UpstreamRateLimitError,
    UpstreamTimeoutError,
    UpstreamValidationError,
    load_fallback_chunks_for_mock,
)
from app.schemas import ChatHistoryItem


def test_healthz_readyz_and_auth_enforcement():
    settings = Settings(RAG_MODE="mock", RAG_INTERNAL_TOKEN="secret-tok-123")
    app = create_app(settings_override=settings)

    with TestClient(app) as client:
        assert client.get("/healthz").status_code == 200
        r_ready = client.get("/readyz")
        assert r_ready.status_code == 200
        assert r_ready.json()["mode"] == "mock"

        # Missing or wrong token -> 401
        r_unauth = client.post("/v1/chat", json={"question": "Apa itu insomnia?"})
        assert r_unauth.status_code == 401
        assert r_unauth.headers.get("cache-control") == "no-store"

        # Wrong content-type -> 415
        r_ct = client.post(
            "/v1/chat",
            headers={"X-Internal-Token": "secret-tok-123", "Content-Type": "text/plain"},
            content="Apa itu insomnia?",
        )
        assert r_ct.status_code == 415

        # Over 32 KiB -> 413
        oversized = json.dumps({"question": "a" * (33 * 1024)})
        r_413 = client.post(
            "/v1/chat",
            headers={"X-Internal-Token": "secret-tok-123", "Content-Type": "application/json"},
            content=oversized,
        )
        assert r_413.status_code == 413

        # Foreign field / >1000 chars / foreign role -> 400
        r_400 = client.post(
            "/v1/chat",
            headers={"X-Internal-Token": "secret-tok-123"},
            json={"question": "a" * 1001},
        )
        assert r_400.status_code == 400

        # Valid mock request -> 200 answered with verified PDF page
        r_ok = client.post(
            "/v1/chat",
            headers={"X-Internal-Token": "secret-tok-123"},
            json={"question": "Apa itu insomnia?"},
        )
        assert r_ok.status_code == 200
        assert r_ok.headers.get("cache-control") == "no-store"
        body = r_ok.json()
        assert body["mode"] == "mock"
        assert body["outcome"] == "answered"
        assert body["sources"][0]["pdfPage"] == 41


def test_readyz_503_in_live_mode_when_missing_key_or_bundle(tmp_path):
    settings = Settings(
        RAG_MODE="live",
        RAG_INTERNAL_TOKEN="secret-tok-123",
        GEMINI_API_KEY="",
        RAG_ARTIFACT_DIR=tmp_path / "missing",
    )
    app = create_app(settings_override=settings)
    with TestClient(app) as client:
        r_ready = client.get("/readyz")
        assert r_ready.status_code == 503
        assert r_ready.json()["status"] == "not_ready"


def test_error_mapping_and_safe_logging(caplog):
    settings = Settings(RAG_MODE="mock", RAG_INTERNAL_TOKEN="secret-tok-123")
    mock_chunks = load_fallback_chunks_for_mock(settings)

    class StubEngine(RagEngine):
        def __init__(self, mode_err: str):
            super().__init__(settings=settings, mock_chunks=mock_chunks)
            self.mode_err = mode_err

        def answer(self, question: str, history: list[ChatHistoryItem], request_id: str):
            if self.mode_err == "b12":
                raise UpstreamValidationError("foreign id")
            if self.mode_err == "429":
                raise UpstreamRateLimitError("quota")
            if self.mode_err == "504":
                raise UpstreamTimeoutError("timeout")
            return super().answer(question, history, request_id)

    for err_kind, expected_status, expected_code in (
        ("b12", 502, "INVALID_UPSTREAM_RESPONSE"),
        ("429", 429, "RATE_LIMITED"),
        ("504", 504, "TIMEOUT"),
    ):
        state = ServiceState(
            settings=settings,
            ready=True,
            readiness_error=None,
            bundle=None,
            engine=StubEngine(err_kind),
            index_version="test",
        )
        app = create_app(state_override=state)
        with TestClient(app) as client:
            res = client.post(
                "/v1/chat",
                headers={"X-Internal-Token": "secret-tok-123"},
                json={"question": "Apa itu REM?"},
            )
            assert res.status_code == expected_status
            assert res.json()["error"]["code"] == expected_code

    # Verify logs never contain sensitive user input or token
    caplog.set_level(logging.INFO, logger="healthysleep.rag")
    app_ok = create_app(settings_override=settings)
    with TestClient(app_ok) as client:
        client.post(
            "/v1/chat",
            headers={"X-Internal-Token": "secret-tok-123"},
            json={"question": "Ini pertanyaan rahasia demo@example.invalid"},
        )
    joined_logs = "\n".join(rec.message for rec in caplog.records)
    assert "demo@example.invalid" not in joined_logs
    assert "pertanyaan rahasia" not in joined_logs
    assert "secret-tok-123" not in joined_logs
