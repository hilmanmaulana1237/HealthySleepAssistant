from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_QUESTION_CHARS = 1000
MAX_HISTORY_ITEMS = 4
MAX_HISTORY_CONTENT_CHARS = 1000
MAX_ANSWER_BLOCK_CHARS = 1000
MAX_ANSWER_BLOCKS = 4
PDF_PAGE_MIN = 1
PDF_PAGE_MAX = 72


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ChatHistoryItem(StrictModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_HISTORY_CONTENT_CHARS)


class ChatRequest(StrictModel):
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=MAX_HISTORY_ITEMS)


ChatOutcome = Literal[
    "answered",
    "outside_scope",
    "clarification",
    "medical_boundary",
    "urgent_help",
    "privacy_boundary",
]

ChatMode = Literal["live", "mock"]


class ChatBlock(StrictModel):
    text: str = Field(min_length=1, max_length=MAX_ANSWER_BLOCK_CHARS)
    sourceIds: list[str] = Field(min_length=1)


class ChatSource(StrictModel):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    pdfPage: int = Field(ge=PDF_PAGE_MIN, le=PDF_PAGE_MAX)
    printedPage: int | None = Field(default=None, ge=1, le=PDF_PAGE_MAX)
    section: str | None = None
    excerpt: str | None = Field(default=None, max_length=600)


class ChatResponse(StrictModel):
    requestId: str = Field(min_length=1)
    mode: ChatMode
    outcome: ChatOutcome
    blocks: list[ChatBlock] = Field(max_length=MAX_ANSWER_BLOCKS)
    sources: list[ChatSource]
    message: str | None = None

    @model_validator(mode="after")
    def check_outcome_invariants(self) -> ChatResponse:
        if self.outcome == "answered":
            if not self.blocks:
                raise ValueError("Outcome answered requires at least one block.")
            source_map = {src.id: src for src in self.sources}
            if len(source_map) != len(self.sources):
                raise ValueError("Duplicate source IDs are not allowed.")
            referenced: set[str] = set()
            for block in self.blocks:
                for sid in block.sourceIds:
                    referenced.add(sid)
                    if sid not in source_map:
                        raise ValueError(f"Block references unknown sourceId: {sid}")
            if referenced != set(source_map.keys()):
                raise ValueError("Sources must match the exact set referenced by blocks.")
        else:
            if self.blocks or self.sources:
                raise ValueError("Non-answered outcome must have empty blocks and sources.")
            if not self.message:
                raise ValueError("Non-answered outcome requires a non-empty message.")
        return self


class ChatErrorDetail(StrictModel):
    code: Literal[
        "INVALID_REQUEST",
        "UNAUTHORIZED",
        "PAYLOAD_TOO_LARGE",
        "UNSUPPORTED_MEDIA_TYPE",
        "RATE_LIMITED",
        "INVALID_UPSTREAM_RESPONSE",
        "SERVICE_UNAVAILABLE",
        "TIMEOUT",
    ]
    message: str = Field(min_length=1)
    retryable: bool


class ChatErrorResponse(StrictModel):
    requestId: str = Field(min_length=1)
    error: ChatErrorDetail


class ChunkRecord(StrictModel):
    chunkId: str = Field(min_length=1)
    sourceId: str = Field(min_length=1)
    pdfPage: int = Field(ge=PDF_PAGE_MIN, le=PDF_PAGE_MAX)
    printedPage: int | None = Field(default=None, ge=1, le=PDF_PAGE_MAX)
    section: str | None = None
    kind: Literal["main", "anecdote"]
    text: str = Field(min_length=1)
    embeddingText: str | None = None

    @field_validator("text")
    @classmethod
    def check_text_nonempty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Chunk text must be non-empty.")
        return value


class GeminiAnswerBlockSchema(BaseModel):
    """Schema sent to Gemini API (must not emit additionalProperties)."""

    text: str
    chunkIds: list[str]


class GeminiStructuredSchema(BaseModel):
    """Schema sent to Gemini API (must not emit additionalProperties)."""

    outcome: Literal["answered", "outside_scope", "clarification"]
    blocks: list[GeminiAnswerBlockSchema]
    message: str | None = None


class GeminiAnswerBlock(StrictModel):
    text: str = Field(min_length=1, max_length=MAX_ANSWER_BLOCK_CHARS)
    chunkIds: list[str] = Field(default_factory=list)


class GeminiStructuredOutput(StrictModel):
    outcome: Literal["answered", "outside_scope", "clarification"]
    blocks: list[GeminiAnswerBlock] = Field(default_factory=list, max_length=MAX_ANSWER_BLOCKS)
    message: str | None = None
