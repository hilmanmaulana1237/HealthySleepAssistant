from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    rag_mode: Literal["mock", "live"] = Field(default="mock", alias="RAG_MODE")
    rag_internal_token: str = Field(default="", alias="RAG_INTERNAL_TOKEN")
    rag_artifact_dir: Path = Field(
        default=Path("./artifacts/current"),
        alias="RAG_ARTIFACT_DIR",
    )

    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_chat_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_CHAT_MODEL")
    gemini_embedding_model: str = Field(
        default="gemini-embedding-001",
        alias="GEMINI_EMBEDDING_MODEL",
    )
    gemini_embedding_dim: int = Field(default=768, alias="GEMINI_EMBEDDING_DIM")
    gemini_embedding_doc_format: str = Field(
        default="RETRIEVAL_DOCUMENT",
        alias="GEMINI_EMBEDDING_DOC_FORMAT",
    )
    gemini_embedding_query_format: str = Field(
        default="RETRIEVAL_QUERY",
        alias="GEMINI_EMBEDDING_QUERY_FORMAT",
    )

    rag_top_k: int = Field(default=4, alias="RAG_TOP_K")
    rag_similarity_threshold: float = Field(default=0.58, alias="RAG_SIMILARITY_THRESHOLD")
    rag_request_timeout_seconds: float = Field(
        default=20.0,
        alias="RAG_REQUEST_TIMEOUT_SECONDS",
    )
    rag_max_context_chars: int = Field(default=6800, alias="RAG_MAX_CONTEXT_CHARS")


def load_settings() -> Settings:
    return Settings()
