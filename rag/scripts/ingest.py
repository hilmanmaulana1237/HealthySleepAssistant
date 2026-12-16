from __future__ import annotations

import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path

RAG_ROOT = Path(__file__).resolve().parent.parent
if str(RAG_ROOT) not in sys.path:
    sys.path.insert(0, str(RAG_ROOT))

from app.config import load_settings
from app.corpus_pdf import (
    DEFAULT_CHUNK_OVERLAP,
    DEFAULT_CHUNK_SIZE,
    extract_corpus,
)
from app.embeddings import (
    DeterministicTestEmbeddingProvider,
    EmbeddingProvider,
    GeminiEmbeddingProvider,
)
from app.index_store import build_and_promote_bundle


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="HealthySleep PDF extraction, audit, and FAISS index builder."
    )
    parser.add_argument(
        "--mode",
        choices=["extract", "build-index"],
        required=True,
        help="extract (no API key) or build-index (creates FAISS bundle).",
    )
    parser.add_argument(
        "--pdf",
        type=Path,
        required=True,
        help="Explicit path to canonical healthy_sleep.pdf.",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        required=True,
        help="Output directory for audit/artifacts bundle.",
    )
    parser.add_argument(
        "--chunk-size",
        type=int,
        default=DEFAULT_CHUNK_SIZE,
        help="Maximum characters per chunk (default: 2000).",
    )
    parser.add_argument(
        "--chunk-overlap",
        type=int,
        default=DEFAULT_CHUNK_OVERLAP,
        help="Character overlap within same page (default: 200).",
    )
    parser.add_argument(
        "--provider",
        choices=["gemini", "deterministic-test"],
        default="gemini",
        help="Embedding provider for build-index (default: gemini).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    chunks, audit = extract_corpus(
        args.pdf,
        chunk_size=args.chunk_size,
        chunk_overlap=args.chunk_overlap,
    )
    audit_dict = asdict(audit)

    if args.mode == "extract":
        args.out_dir.mkdir(parents=True, exist_ok=True)
        (args.out_dir / "corpus_audit.json").write_text(
            json.dumps(audit_dict, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        with (args.out_dir / "chunks_preview.jsonl").open(
            "w", encoding="utf-8", newline="\n"
        ) as f:
            for c in chunks:
                f.write(c.model_dump_json() + "\n")

        print(
            f"[extract] OK: pages={audit.page_count}, included={len(audit.included_pages)}, "
            f"excluded={len(audit.excluded_pages)}, chunks={audit.total_chunks} "
            f"(main={audit.main_chunks}, anecdote={audit.anecdote_chunks}), sha256={audit.pdf_sha256}"
        )
        return 0

    settings = load_settings()
    provider: EmbeddingProvider
    if args.provider == "deterministic-test":
        provider = DeterministicTestEmbeddingProvider(dim=64)
    else:
        provider = GeminiEmbeddingProvider(
            api_key=settings.gemini_api_key,
            model_name=settings.gemini_embedding_model,
            dim=settings.gemini_embedding_dim,
            doc_format=settings.gemini_embedding_doc_format,
            query_format=settings.gemini_embedding_query_format,
        )

    texts_to_embed = [c.embeddingText or c.text for c in chunks]
    vectors = provider.embed_documents(texts_to_embed)

    manifest = build_and_promote_bundle(
        out_dir=args.out_dir,
        chunks=chunks,
        vectors=vectors,
        pdf_sha256=audit.pdf_sha256,
        pdf_bytes=audit.pdf_bytes,
        embedding_model=provider.model_name,
        embedding_dim=provider.dim,
        doc_input_format=provider.doc_format,
        query_input_format=provider.query_format,
        chunk_size=args.chunk_size,
        chunk_overlap=args.chunk_overlap,
        audit_payload=audit_dict,
    )
    print(
        f"[build-index] OK: dir={args.out_dir}, chunks={manifest.chunkCount}, "
        f"model={manifest.embeddingModel}, dim={manifest.embeddingDim}, "
        f"index_sha256={manifest.artifacts['index.faiss'].sha256}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
