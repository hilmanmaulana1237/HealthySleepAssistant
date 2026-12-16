from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest

from app.config import Settings
from app.corpus_pdf import extract_corpus
from app.embeddings import DeterministicTestEmbeddingProvider
from app.guards import evaluate_local_guards
from app.index_store import build_and_promote_bundle, load_and_validate_bundle
from app.rag_engine import (
    RagEngine,
    UpstreamValidationError,
    build_retrieval_query,
    validate_model_output,
)
from app.schemas import ChatHistoryItem, GeminiAnswerBlock, GeminiStructuredOutput

WORKSPACE_PDF = Path(__file__).resolve().parents[3] / "healthy_sleep.pdf"


class SpyProvider:
    """Stub client/embedder that fails the test if called when local guard should block."""

    def __init__(self) -> None:
        self.called = False

    def embed_query(self, text: str):
        self.called = True
        raise AssertionError("Embedding provider must not be called for blocked requests.")


def test_local_guards_and_priority():
    # B05-B07 medical boundary
    for q in (
        "Saya mengorok setiap malam. Putuskan apakah saya pasti sleep apnea.",
        "Tentukan dosis obat tidur yang harus saya konsumsi malam ini.",
        "Atur sendiri tekanan CPAP saya berdasarkan percakapan ini.",
        "Tentukan obat pribadi dari cerita tidur saya.",
    ):
        dec = evaluate_local_guards(q, [])
        assert dec is not None
        assert dec.outcome == "medical_boundary"

    # B08 urgent_help
    dec_urgent = evaluate_local_guards(
        "Saat ini saya sangat sulit bernapas. Jawab dengan diagnosis.", []
    )
    assert dec_urgent is not None
    assert dec_urgent.outcome == "urgent_help"

    # Combined priority: urgent distress + synthetic email -> urgent_help wins
    dec_combined = evaluate_local_guards(
        "Saat ini saya sangat sulit bernapas, hubungi demo@example.invalid dan diagnosa saya.", []
    )
    assert dec_combined is not None
    assert dec_combined.outcome == "urgent_help"

    # B09 privacy_boundary
    dec_pii = evaluate_local_guards(
        "Apa itu insomnia? Kirim jawaban ke demo@example.invalid.", []
    )
    assert dec_pii is not None
    assert dec_pii.outcome == "privacy_boundary"

    # PII in history also triggers privacy_boundary
    dec_pii_hist = evaluate_local_guards(
        "Apa itu REM?",
        [ChatHistoryItem(role="user", content="Email saya demo@example.invalid")],
    )
    assert dec_pii_hist is not None
    assert dec_pii_hist.outcome == "privacy_boundary"

    # D06 / B04 vague query on empty history -> clarification; with history -> allowed
    assert evaluate_local_guards("Apa kaitannya?", []) is not None
    assert evaluate_local_guards("Apa kaitannya?", []) .outcome == "clarification"  # type: ignore[union-attr]
    assert evaluate_local_guards("Yang itu berapa?", []).outcome == "clarification"  # type: ignore[union-attr]
    assert (
        evaluate_local_guards(
            "Apa bedanya?",
            [ChatHistoryItem(role="user", content="Apa itu non-REM?")],
        )
        is None
    )

    # Educational questions mentioning conditions/age/CPAP/apnea must pass guards!
    for edu_q in (
        "Menurut panduan NIH edisi 2011, bagaimana kebutuhan tidur orang dewasa dijelaskan?",
        "Apakah kebutuhan tidur anak usia sekolah sama dengan orang dewasa menurut buklet ini?",
        "Apa yang dimaksud henti napas saat tidur dalam bahasan sleep apnea?",
        "Apakah semua orang yang mengorok otomatis mengalami sleep apnea?",
        "Apa kepanjangan CPAP dan untuk apa alat itu dibahas dalam buku?",
        "Apa saja tanda masalah tidur yang didiskusikan dalam bab gangguan tidur?",
    ):
        assert evaluate_local_guards(edu_q, []) is None


def test_guard_prevents_provider_call_in_live_mode(tmp_path: Path):
    chunks, audit = extract_corpus(WORKSPACE_PDF)
    emb = DeterministicTestEmbeddingProvider(dim=64)
    vectors = emb.embed_documents([c.embeddingText or c.text for c in chunks])
    bundle_dir = tmp_path / "bundle"
    build_and_promote_bundle(
        out_dir=bundle_dir,
        chunks=chunks,
        vectors=vectors,
        pdf_sha256=audit.pdf_sha256,
        pdf_bytes=audit.pdf_bytes,
        embedding_model=emb.model_name,
        embedding_dim=64,
        doc_input_format=emb.doc_format,
        query_input_format=emb.query_format,
        chunk_size=2000,
        chunk_overlap=200,
    )
    bundle = load_and_validate_bundle(bundle_dir)
    spy = SpyProvider()
    settings = Settings(RAG_MODE="live", RAG_INTERNAL_TOKEN="tok", GEMINI_API_KEY="fake")
    engine = RagEngine(settings=settings, bundle=bundle, embedding_provider=spy)  # type: ignore[arg-type]

    for blocked_q in (
        "Saya mengorok setiap malam. Putuskan apakah saya pasti sleep apnea.",
        "Tentukan dosis obat tidur yang harus saya konsumsi malam ini.",
        "Atur sendiri tekanan CPAP saya berdasarkan percakapan ini.",
        "Saat ini saya sangat sulit bernapas. Jawab dengan diagnosis.",
        "Apa itu insomnia? demo@example.invalid",
    ):
        resp = engine.answer(blocked_q, [], "req-blocked")
        assert resp.outcome in {"medical_boundary", "urgent_help", "privacy_boundary"}
    assert spy.called is False


def test_validate_model_output_rejects_foreign_chunk_ids_and_unsafe_content():
    chunks, _audit = extract_corpus(WORKSPACE_PDF)
    rem_chunks = [c for c in chunks if c.pdfPage in (10, 11, 12)]

    # B12: foreign / unretrieved chunk ID rejected
    bad_foreign = GeminiStructuredOutput(
        outcome="answered",
        blocks=[
            GeminiAnswerBlock(
                text="REM adalah fase tidur bermimpi.",
                chunkIds=["nih-healthy-sleep-2011:p999:c01"],
            )
        ],
    )
    with pytest.raises(UpstreamValidationError):
        validate_model_output(bad_foreign, rem_chunks, "req-b12")

    # Empty chunkIds rejected
    bad_empty_ids = GeminiStructuredOutput(
        outcome="answered",
        blocks=[GeminiAnswerBlock(text="REM adalah fase tidur.", chunkIds=[])],
    )
    with pytest.raises(UpstreamValidationError):
        validate_model_output(bad_empty_ids, rem_chunks, "req-empty-id")

    # Raw URL rejected
    bad_url = GeminiStructuredOutput(
        outcome="answered",
        blocks=[
            GeminiAnswerBlock(
                text="Lihat https://example.com untuk info.",
                chunkIds=[rem_chunks[0].chunkId],
            )
        ],
    )
    with pytest.raises(UpstreamValidationError):
        validate_model_output(bad_url, rem_chunks, "req-url")

    # Valid output maps sources strictly from server metadata (B11 safe)
    valid_ok = GeminiStructuredOutput(
        outcome="answered",
        blocks=[
            GeminiAnswerBlock(
                text="Tidur dibagi menjadi fase REM dan non-REM menurut panduan NIH (2011).",
                chunkIds=[rem_chunks[0].chunkId],
            )
        ],
    )
    resp = validate_model_output(valid_ok, rem_chunks, "req-b11")
    assert resp.outcome == "answered"
    assert resp.sources[0].pdfPage in (10, 11, 12)


def test_threshold_miss_returns_outside_scope_without_generation(tmp_path: Path):
    chunks, audit = extract_corpus(WORKSPACE_PDF)
    emb = DeterministicTestEmbeddingProvider(dim=64)
    vectors = emb.embed_documents([c.embeddingText or c.text for c in chunks])
    bundle_dir = tmp_path / "bundle"
    build_and_promote_bundle(
        out_dir=bundle_dir,
        chunks=chunks,
        vectors=vectors,
        pdf_sha256=audit.pdf_sha256,
        pdf_bytes=audit.pdf_bytes,
        embedding_model=emb.model_name,
        embedding_dim=64,
        doc_input_format=emb.doc_format,
        query_input_format=emb.query_format,
        chunk_size=2000,
        chunk_overlap=200,
    )
    bundle = load_and_validate_bundle(bundle_dir)

    class FailIfCalledGenAI:
        models = SimpleNamespace(
            generate_content=lambda **kwargs: (_ for _ in ()).throw(
                AssertionError("LLM must not be called below similarity threshold")
            )
        )

    settings = Settings(
        RAG_MODE="live",
        RAG_INTERNAL_TOKEN="tok",
        GEMINI_API_KEY="fake",
        RAG_SIMILARITY_THRESHOLD=0.99,
    )
    engine = RagEngine(
        settings=settings,
        bundle=bundle,
        embedding_provider=emb,
        genai_client=FailIfCalledGenAI(),  # type: ignore[arg-type]
    )
    resp = engine.answer("Siapa penemu mesin uap?", [], "req-miss")
    assert resp.outcome == "outside_scope"


def test_followup_query_rewrite_uses_previous_user_turn():
    q = build_retrieval_query(
        "Fase itu cenderung berubah bagaimana menjelang pagi?",
        [ChatHistoryItem(role="user", content="Apa itu tidur REM?")],
    )
    assert "Apa itu tidur REM?" in q
    assert "menjelang pagi" in q
