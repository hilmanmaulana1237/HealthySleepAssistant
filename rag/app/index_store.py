from __future__ import annotations

import json
import shutil
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import faiss
import numpy as np
import pymupdf
from pydantic import BaseModel, ConfigDict, Field

from app.corpus_pdf import (
    EXPECTED_PAGE_COUNT,
    EXPECTED_PDF_SHA256,
    SOURCE_EDITION,
    SOURCE_ID,
    SOURCE_TITLE,
    compute_file_sha256,
)
from app.embeddings import l2_normalize
from app.schemas import ChunkRecord

BUNDLE_SCHEMA_VERSION = "1.0.0"


class BundleValidationError(RuntimeError):
    """Raised when a local FAISS bundle fails integrity or compatibility checks."""


class ArtifactDigest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sha256: str = Field(min_length=64, max_length=64)
    bytes: int = Field(gt=0)


class BundleManifest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemaVersion: str
    sourceId: str
    sourceTitle: str
    sourceEdition: str
    pdfSha256: str
    pdfBytes: int
    pageCount: int
    embeddingModel: str
    embeddingDim: int = Field(gt=0)
    docInputFormat: str
    queryInputFormat: str
    normalization: str
    indexType: str
    chunkSize: int
    chunkOverlap: int
    pymupdfVersion: str
    faissVersion: str
    createdAt: str
    chunkCount: int = Field(gt=0)
    mainChunkCount: int = Field(ge=0)
    anecdoteChunkCount: int = Field(ge=0)
    artifacts: dict[str, ArtifactDigest]


@dataclass(frozen=True)
class RetrievedChunk:
    chunk: ChunkRecord
    score: float


class LoadedBundle:
    def __init__(
        self,
        manifest: BundleManifest,
        chunks: list[ChunkRecord],
        index: faiss.Index,
        bundle_dir: Path,
    ) -> None:
        self.manifest = manifest
        self.chunks = chunks
        self.chunks_by_id = {c.chunkId: c for c in chunks}
        self.index = index
        self.bundle_dir = bundle_dir

    def search(
        self,
        query_vector: np.ndarray,
        top_k: int = 4,
        prefer_main: bool = True,
    ) -> list[RetrievedChunk]:
        if top_k <= 0:
            return []
        vec = np.asarray(query_vector, dtype=np.float32)
        if vec.ndim == 1:
            vec = vec.reshape(1, -1)
        if vec.shape != (1, self.manifest.embeddingDim):
            raise BundleValidationError(
                f"Query vector dimension mismatch: expected {self.manifest.embeddingDim}, got {vec.shape}."
            )
        norm_vec = l2_normalize(vec)
        candidate_k = min(len(self.chunks), max(top_k * 3, 12) if prefer_main else top_k)
        scores, indices = self.index.search(norm_vec, candidate_k)

        main_hits: list[RetrievedChunk] = []
        anecdote_hits: list[RetrievedChunk] = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self.chunks):
                continue
            chunk = self.chunks[int(idx)]
            hit = RetrievedChunk(chunk=chunk, score=float(score))
            if prefer_main and chunk.kind != "main":
                anecdote_hits.append(hit)
            else:
                main_hits.append(hit)

        if not prefer_main:
            return main_hits[:top_k]

        combined = main_hits[:top_k]
        if len(combined) < top_k:
            combined.extend(anecdote_hits[: top_k - len(combined)])
        return combined


def build_and_promote_bundle(
    *,
    out_dir: Path,
    chunks: list[ChunkRecord],
    vectors: np.ndarray,
    pdf_sha256: str,
    pdf_bytes: int,
    embedding_model: str,
    embedding_dim: int,
    doc_input_format: str,
    query_input_format: str,
    chunk_size: int,
    chunk_overlap: int,
    audit_payload: dict[str, object] | None = None,
) -> BundleManifest:
    if not chunks:
        raise BundleValidationError("Cannot build bundle from empty chunk list.")

    vec_matrix = np.asarray(vectors, dtype=np.float32)
    if vec_matrix.shape != (len(chunks), embedding_dim):
        raise BundleValidationError(
            f"Vector count/dimension mismatch: expected ({len(chunks)}, {embedding_dim}), got {vec_matrix.shape}."
        )
    norm_matrix = l2_normalize(vec_matrix)

    index = faiss.IndexFlatIP(embedding_dim)
    index.add(norm_matrix)
    if index.ntotal != len(chunks):
        raise BundleValidationError(
            f"FAISS ntotal mismatch after add: {index.ntotal} != {len(chunks)}"
        )

    out_dir.parent.mkdir(parents=True, exist_ok=True)
    staging_dir = out_dir.parent / f".staging_{out_dir.name}_{uuid.uuid4().hex[:8]}"
    backup_dir = out_dir.parent / f".backup_{out_dir.name}_{uuid.uuid4().hex[:8]}"
    staging_dir.mkdir(parents=True, exist_ok=False)

    try:
        index_path = staging_dir / "index.faiss"
        chunks_path = staging_dir / "chunks.jsonl"
        manifest_path = staging_dir / "manifest.json"

        faiss.write_index(index, str(index_path))
        with chunks_path.open("w", encoding="utf-8", newline="\n") as f:
            for chunk in chunks:
                f.write(chunk.model_dump_json() + "\n")

        if audit_payload is not None:
            (staging_dir / "corpus_audit.json").write_text(
                json.dumps(audit_payload, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )

        manifest = BundleManifest(
            schemaVersion=BUNDLE_SCHEMA_VERSION,
            sourceId=SOURCE_ID,
            sourceTitle=SOURCE_TITLE,
            sourceEdition=SOURCE_EDITION,
            pdfSha256=pdf_sha256,
            pdfBytes=pdf_bytes,
            pageCount=EXPECTED_PAGE_COUNT,
            embeddingModel=embedding_model,
            embeddingDim=embedding_dim,
            docInputFormat=doc_input_format,
            queryInputFormat=query_input_format,
            normalization="l2",
            indexType="IndexFlatIP",
            chunkSize=chunk_size,
            chunkOverlap=chunk_overlap,
            pymupdfVersion=getattr(pymupdf, "__version__", "unknown"),
            faissVersion=getattr(faiss, "__version__", "unknown"),
            createdAt=datetime.now(timezone.utc).isoformat(),
            chunkCount=len(chunks),
            mainChunkCount=sum(1 for c in chunks if c.kind == "main"),
            anecdoteChunkCount=sum(1 for c in chunks if c.kind == "anecdote"),
            artifacts={
                "index.faiss": ArtifactDigest(
                    sha256=compute_file_sha256(index_path),
                    bytes=index_path.stat().st_size,
                ),
                "chunks.jsonl": ArtifactDigest(
                    sha256=compute_file_sha256(chunks_path),
                    bytes=chunks_path.stat().st_size,
                ),
            },
        )
        manifest_path.write_text(
            manifest.model_dump_json(indent=2) + "\n",
            encoding="utf-8",
        )

        # Validate staging bundle before promoting
        load_and_validate_bundle(
            staging_dir,
            expected_pdf_sha256=pdf_sha256,
            expected_embedding_model=embedding_model,
            expected_dim=embedding_dim,
            expected_doc_format=doc_input_format,
            expected_query_format=query_input_format,
        )

        had_existing = out_dir.exists()
        if had_existing:
            out_dir.replace(backup_dir)
        try:
            staging_dir.replace(out_dir)
        except Exception:
            if had_existing and backup_dir.exists() and not out_dir.exists():
                backup_dir.replace(out_dir)
            raise
        if backup_dir.exists():
            shutil.rmtree(backup_dir, ignore_errors=True)
        return manifest
    finally:
        if staging_dir.exists():
            shutil.rmtree(staging_dir, ignore_errors=True)


def load_and_validate_bundle(
    bundle_dir: Path,
    *,
    expected_pdf_sha256: str = EXPECTED_PDF_SHA256,
    expected_embedding_model: str | None = None,
    expected_dim: int | None = None,
    expected_doc_format: str | None = None,
    expected_query_format: str | None = None,
) -> LoadedBundle:
    if not bundle_dir.exists() or not bundle_dir.is_dir():
        raise BundleValidationError(f"Artifact directory does not exist: {bundle_dir}")

    manifest_path = bundle_dir / "manifest.json"
    chunks_path = bundle_dir / "chunks.jsonl"
    index_path = bundle_dir / "index.faiss"

    for required in (manifest_path, chunks_path, index_path):
        if not required.exists() or not required.is_file():
            raise BundleValidationError(f"Missing required artifact file: {required.name}")

    try:
        manifest = BundleManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise BundleValidationError(f"Invalid manifest.json: {exc}") from exc

    if manifest.schemaVersion != BUNDLE_SCHEMA_VERSION:
        raise BundleValidationError(
            f"Unsupported bundle schemaVersion: {manifest.schemaVersion}"
        )
    if manifest.pdfSha256.lower() != expected_pdf_sha256.lower():
        raise BundleValidationError(
            f"Bundle PDF SHA-256 mismatch: {manifest.pdfSha256} != {expected_pdf_sha256}"
        )
    if expected_embedding_model and manifest.embeddingModel != expected_embedding_model:
        raise BundleValidationError(
            f"Embedding model mismatch: bundle={manifest.embeddingModel}, config={expected_embedding_model}"
        )
    if expected_dim and manifest.embeddingDim != expected_dim:
        raise BundleValidationError(
            f"Embedding dimension mismatch: bundle={manifest.embeddingDim}, config={expected_dim}"
        )
    if expected_doc_format and manifest.docInputFormat != expected_doc_format:
        raise BundleValidationError(
            f"Doc format mismatch: bundle={manifest.docInputFormat}, config={expected_doc_format}"
        )
    if expected_query_format and manifest.queryInputFormat != expected_query_format:
        raise BundleValidationError(
            f"Query format mismatch: bundle={manifest.queryInputFormat}, config={expected_query_format}"
        )

    for fname, file_path in (("index.faiss", index_path), ("chunks.jsonl", chunks_path)):
        digest = manifest.artifacts.get(fname)
        if not digest:
            raise BundleValidationError(f"Manifest missing digest for {fname}")
        actual_sha = compute_file_sha256(file_path)
        actual_bytes = file_path.stat().st_size
        if actual_sha.lower() != digest.sha256.lower() or actual_bytes != digest.bytes:
            raise BundleValidationError(f"Checksum/size mismatch for {fname}")

    chunks: list[ChunkRecord] = []
    seen_ids: set[str] = set()
    with chunks_path.open("r", encoding="utf-8") as f:
        for line_no, raw_line in enumerate(f, start=1):
            stripped = raw_line.strip()
            if not stripped:
                continue
            try:
                rec = ChunkRecord.model_validate_json(stripped)
            except Exception as exc:
                raise BundleValidationError(
                    f"Invalid chunk record at line {line_no}: {exc}"
                ) from exc
            if rec.chunkId in seen_ids:
                raise BundleValidationError(f"Duplicate chunkId in chunks.jsonl: {rec.chunkId}")
            seen_ids.add(rec.chunkId)
            chunks.append(rec)

    if len(chunks) != manifest.chunkCount:
        raise BundleValidationError(
            f"Chunk count mismatch: chunks.jsonl={len(chunks)}, manifest={manifest.chunkCount}"
        )

    try:
        index = faiss.read_index(str(index_path))
    except Exception as exc:
        raise BundleValidationError(f"Failed to read index.faiss: {exc}") from exc

    if index.d != manifest.embeddingDim:
        raise BundleValidationError(
            f"FAISS dimension mismatch: index.d={index.d}, manifest={manifest.embeddingDim}"
        )
    if index.ntotal != len(chunks):
        raise BundleValidationError(
            f"FAISS vector count mismatch: ntotal={index.ntotal}, chunks={len(chunks)}"
        )

    return LoadedBundle(manifest=manifest, chunks=chunks, index=index, bundle_dir=bundle_dir)
