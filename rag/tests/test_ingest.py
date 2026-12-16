from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.corpus_pdf import (
    EXPECTED_PDF_SHA256,
    CorpusValidationError,
    extract_corpus,
)
from app.embeddings import DeterministicTestEmbeddingProvider
from app.index_store import (
    BundleValidationError,
    build_and_promote_bundle,
    load_and_validate_bundle,
)

WORKSPACE_PDF = Path(__file__).resolve().parents[3] / "healthy_sleep.pdf"


def test_extract_corpus_is_reproducible_and_validates_metadata():
    chunks_a, audit_a = extract_corpus(WORKSPACE_PDF)
    chunks_b, audit_b = extract_corpus(WORKSPACE_PDF)

    assert audit_a.pdf_sha256 == EXPECTED_PDF_SHA256
    assert audit_a.page_count == 72
    assert audit_a.empty_text_pages == [2, 4, 6, 70]
    assert [c.model_dump() for c in chunks_a] == [c.model_dump() for c in chunks_b]
    assert audit_a.total_chunks == audit_b.total_chunks

    # Printed page mapping checks (PDF 7=1, 34=28, 60=54) and no page crossing
    by_page = {c.pdfPage: c for c in chunks_a}
    assert by_page[7].printedPage == 1
    assert by_page[34].printedPage == 28
    assert by_page[60].printedPage == 54

    # Page 61 is empty Sleep Diary continuation and must be excluded
    assert 61 not in by_page
    assert any(item["pdfPage"] == 61 for item in audit_a.excluded_pages)

    # Page 60 Sample Sleep Diary contains verified morning/evening fields
    diary_text = by_page[60].text
    assert "Complete in the Morning" in diary_text
    assert "Complete in the Evening" in diary_text
    assert "Medications taken last night" in diary_text

    # Pure anecdote pages are marked as anecdote, never main
    for pno in (24, 45, 52, 55, 58):
        page_chunks = [c for c in chunks_a if c.pdfPage == pno]
        assert page_chunks
        assert all(c.kind == "anecdote" for c in page_chunks)

    # No chunk exceeds max size or lacks text
    assert all(1 <= len(c.text) <= 2000 for c in chunks_a)


def test_rejects_wrong_pdf_hash(tmp_path: Path):
    fake_pdf = tmp_path / "wrong.pdf"
    fake_pdf.write_bytes(b"%PDF-1.4 wrong")
    with pytest.raises(CorpusValidationError):
        extract_corpus(fake_pdf)


def test_build_promote_and_detect_bundle_mismatch(tmp_path: Path):
    chunks, audit = extract_corpus(WORKSPACE_PDF)
    provider = DeterministicTestEmbeddingProvider(dim=64)
    vectors = provider.embed_documents([c.embeddingText or c.text for c in chunks])
    out_dir = tmp_path / "bundle"

    manifest = build_and_promote_bundle(
        out_dir=out_dir,
        chunks=chunks,
        vectors=vectors,
        pdf_sha256=audit.pdf_sha256,
        pdf_bytes=audit.pdf_bytes,
        embedding_model=provider.model_name,
        embedding_dim=provider.dim,
        doc_input_format=provider.doc_format,
        query_input_format=provider.query_format,
        chunk_size=2000,
        chunk_overlap=200,
    )
    assert manifest.chunkCount == len(chunks)

    loaded = load_and_validate_bundle(
        out_dir,
        expected_embedding_model=provider.model_name,
        expected_dim=64,
        expected_doc_format=provider.doc_format,
        expected_query_format=provider.query_format,
    )
    qvec = provider.embed_query("insomnia sleep apnea")
    hits = loaded.search(qvec, top_k=4, prefer_main=True)
    assert len(hits) == 4
    assert all(h.chunk.kind == "main" for h in hits)

    # Dimension mismatch rejected
    with pytest.raises(BundleValidationError):
        load_and_validate_bundle(out_dir, expected_dim=768)

    # Checksum tamper rejected
    chunks_file = out_dir / "chunks.jsonl"
    chunks_file.write_text(chunks_file.read_text(encoding="utf-8") + "\n", encoding="utf-8")
    # Modifying newline without changing lines wouldn't alter chunks, alter text instead:
    raw = chunks_file.read_text(encoding="utf-8")
    first_line, rest = raw.split("\n", 1)
    obj = json.loads(first_line)
    obj["text"] = obj["text"] + " tampered"
    chunks_file.write_text(json.dumps(obj) + "\n" + rest, encoding="utf-8")
    with pytest.raises(BundleValidationError):
        load_and_validate_bundle(out_dir)
