from __future__ import annotations

import hashlib
import time
from typing import Protocol

import numpy as np
from google import genai
from google.genai import types


class EmbeddingError(RuntimeError):
    """Raised when embedding generation fails or produces invalid vectors."""


class EmbeddingProvider(Protocol):
    model_name: str
    dim: int
    doc_format: str
    query_format: str

    def embed_documents(self, texts: list[str]) -> np.ndarray: ...

    def embed_query(self, text: str) -> np.ndarray: ...


def l2_normalize(vectors: np.ndarray) -> np.ndarray:
    arr = np.asarray(vectors, dtype=np.float32)
    if arr.ndim == 1:
        arr = arr.reshape(1, -1)
    if not np.all(np.isfinite(arr)):
        raise EmbeddingError("Embedding vector contains NaN or Inf values.")
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    if np.any(norms <= 1e-12):
        raise EmbeddingError("Embedding vector has zero norm.")
    return (arr / norms).astype(np.float32)


class GeminiEmbeddingProvider:
    def __init__(
        self,
        api_key: str,
        model_name: str = "gemini-embedding-001",
        dim: int = 768,
        doc_format: str = "RETRIEVAL_DOCUMENT",
        query_format: str = "RETRIEVAL_QUERY",
        batch_size: int = 24,
        max_retries: int = 3,
    ) -> None:
        if not api_key.strip():
            raise EmbeddingError("GEMINI_API_KEY is required for Gemini embeddings.")
        self.client = genai.Client(api_key=api_key.strip())
        self.model_name = model_name
        self.dim = dim
        self.doc_format = doc_format
        self.query_format = query_format
        self.batch_size = batch_size
        self.max_retries = max_retries

    def _call_with_retry(self, contents: list[str], task_type: str) -> np.ndarray:
        last_exc: Exception | None = None
        for attempt in range(self.max_retries):
            try:
                response = self.client.models.embed_content(
                    model=self.model_name,
                    contents=contents,
                    config=types.EmbedContentConfig(
                        task_type=task_type,
                        output_dimensionality=self.dim,
                    ),
                )
                embeddings = response.embeddings or []
                if len(embeddings) != len(contents):
                    raise EmbeddingError(
                        f"Expected {len(contents)} embeddings, received {len(embeddings)}."
                    )
                matrix = np.asarray([item.values for item in embeddings], dtype=np.float32)
                if matrix.shape != (len(contents), self.dim):
                    raise EmbeddingError(
                        f"Embedding dimension mismatch: expected ({len(contents)}, {self.dim}), got {matrix.shape}."
                    )
                return l2_normalize(matrix)
            except EmbeddingError:
                raise
            except Exception as exc:
                last_exc = exc
                msg = str(exc)
                is_transient = any(tok in msg for tok in ("429", "500", "502", "503", "504", "RESOURCE_EXHAUSTED"))
                if is_transient and attempt + 1 < self.max_retries:
                    time.sleep(min(2.0 * (2**attempt), 15.0))
                    continue
                raise EmbeddingError(f"Gemini embedding request failed: {type(exc).__name__}") from exc
        raise EmbeddingError(f"Gemini embedding request failed: {type(last_exc).__name__}")

    def embed_documents(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dim), dtype=np.float32)
        batches: list[np.ndarray] = []
        for start in range(0, len(texts), self.batch_size):
            batch = texts[start : start + self.batch_size]
            batches.append(self._call_with_retry(batch, self.doc_format))
        return np.vstack(batches).astype(np.float32)

    def embed_query(self, text: str) -> np.ndarray:
        matrix = self._call_with_retry([text], self.query_format)
        return matrix[0]


class DeterministicTestEmbeddingProvider:
    """Offline deterministic n-gram hashing embedder for unit tests only."""

    def __init__(self, dim: int = 64) -> None:
        self.model_name = "deterministic-test-hash-v1"
        self.dim = dim
        self.doc_format = "TEST_DOCUMENT"
        self.query_format = "TEST_QUERY"

    def _encode_one(self, text: str) -> np.ndarray:
        vec = np.zeros(self.dim, dtype=np.float32)
        tokens = [tok for tok in text.lower().split() if tok]
        if not tokens:
            vec[0] = 1.0
            return vec
        for tok in tokens:
            digest = hashlib.sha256(tok.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "little") % self.dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign
        if np.linalg.norm(vec) <= 1e-12:
            vec[0] = 1.0
        return vec

    def embed_documents(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dim), dtype=np.float32)
        matrix = np.vstack([self._encode_one(t) for t in texts])
        return l2_normalize(matrix)

    def embed_query(self, text: str) -> np.ndarray:
        return l2_normalize(self._encode_one(text))[0]
