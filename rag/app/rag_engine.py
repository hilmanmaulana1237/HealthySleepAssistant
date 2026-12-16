from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from google import genai
from google.genai import types

from app.config import Settings
from app.corpus_pdf import SOURCE_TITLE, extract_corpus
from app.embeddings import EmbeddingProvider, GeminiEmbeddingProvider
from app.guards import (
    CLARIFICATION_MESSAGE,
    OUTSIDE_SCOPE_MESSAGE,
    evaluate_local_guards,
)
from app.index_store import LoadedBundle, RetrievedChunk
from app.schemas import (
    ChatBlock,
    ChatHistoryItem,
    ChatResponse,
    ChatSource,
    ChunkRecord,
    GeminiStructuredOutput,
    GeminiStructuredSchema,
)

FOLLOW_UP_MARKER_RE = re.compile(
    r"\b(?:itu|tersebut|tadi|fase itu|tahap itu|gangguan itu|kondisi itu|alat itu|hal itu|bedanya)\b",
    re.IGNORECASE,
)

RAW_URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)
UNSAFE_ADVICE_RE = re.compile(
    r"\b(?:anda pasti menderita|diagnosis anda adalah|minum dosis|atur tekanan cpap anda ke)\b",
    re.IGNORECASE,
)

# Bilingual query hints derived from common Indonesian sleep terms to improve English PDF matching.
BILINGUAL_QUERY_ALIASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(?:mengorok|mendengkur|ngorok)\b", re.I), "snoring"),
    (re.compile(r"\b(?:jurnal tidur|catatan tidur)\b", re.I), "sleep diary"),
    (re.compile(r"\b(?:kerja sif|kerja shift|shift malam)\b", re.I), "shift work biological clock"),
    (re.compile(r"\b(?:utang tidur|bayar tidur|akhir pekan)\b", re.I), "make up for lost sleep weekends"),
    (re.compile(r"\b(?:jam biologis|ritme sirkadian)\b", re.I), "biological clock circadian melatonin light"),
    (re.compile(r"\b(?:tidur dalam|deep sleep)\b", re.I), "stage 3 deep sleep slow delta waves"),
    (re.compile(r"\b(?:kebersihan tidur|sleep hygiene|kamar tidur|kamar gelap)\b", re.I), "tips for getting a good night sleep bedroom dark quiet"),
    (re.compile(r"\b(?:kafein|kopi)\b", re.I), "caffeine coffee adenosine"),
    (re.compile(r"\b(?:anak usia sekolah|anak sekolah|remaja|lansia|orang dewasa)\b", re.I), "school-age children teenagers adults older people hours sleep"),
    (re.compile(r"\b(?:tekanan darah)\b", re.I), "blood pressure cardiovascular"),
    (re.compile(r"\b(?:katapleksi)\b", re.I), "cataplexy sudden muscle weakness"),
    (re.compile(r"\b(?:henti napas)\b", re.I), "sleep apnea pauses in breathing"),
    (re.compile(r"\b(?:tanda masalah tidur|gejala gangguan tidur)\b", re.I), "common signs of a sleep disorder"),
]

SYSTEM_INSTRUCTION = """You are HealthySleep Assistant, an Indonesian educational sleep-health assistant grounded strictly in excerpts from the NIH/NHLBI booklet "Your Guide to Healthy Sleep" (Revised August 2011, NIH Publication No. 11-5271).

RULES:
1. Answer in clear, polite, easy-to-understand Bahasa Indonesia.
2. Rely ONLY on the numbered context chunks provided in this turn. Never invent facts, statistics, URLs, or page numbers.
3. Terminology equivalence: the NIH booklet is written for general readers using descriptive headings (for example, "Tips for Getting a Good Night's Sleep" rather than the clinical phrase "sleep hygiene", or "pauses in breathing" for apnea). When the chunks explain the substance of the asked sleep concept using equivalent descriptive terms, synthesize what the booklet actually states (and note honestly if the exact label differs) rather than returning outside_scope.
4. Only return outcome="outside_scope" (with blocks=[]) when the provided chunks truly do not address the topic asked (e.g., commercial prices, unrelated subjects, or current-year external policies).
5. If the question is too ambiguous even with the user's question context, return outcome="clarification" with blocks=[].
6. When outcome="answered":
   - Output 1 to 4 concise educational blocks in `blocks`.
   - Each block `text` must be plain text (no markdown links or raw URLs), <= 1000 characters, faithful to the source meaning.
   - Each block MUST list one or more exact `chunkIds` from the context chunks provided in this turn that directly support that block.
   - When the user asks about numbers, durations, or recommendations, note briefly that the guidance comes from the NIH 2011 edition.
   - Never give personal medical diagnoses, drug dosages, or personal medical device settings.
"""


class UpstreamValidationError(RuntimeError):
    """Raised when Gemini output violates schema, citation grounding, or safety rules."""


class UpstreamTimeoutError(RuntimeError):
    """Raised when Gemini API times out."""


class UpstreamRateLimitError(RuntimeError):
    """Raised when Gemini API returns rate-limit / quota exhaustion."""


class UpstreamServiceError(RuntimeError):
    """Raised when Gemini API fails transiently or unexpectedly."""


@dataclass(frozen=True)
class MockFixture:
    patterns: tuple[re.Pattern[str], ...]
    text: str
    pdf_pages: tuple[int, ...]


MOCK_FIXTURES: list[MockFixture] = [
    MockFixture(
        patterns=(re.compile(r"\binsomnia\b", re.I),),
        text=(
            "Menurut panduan NIH Your Guide to Healthy Sleep (revisi 2011), insomnia adalah "
            "kesulitan untuk mulai tidur, kesulitan tetap tertidur, atau tidur yang terasa tidak "
            "menyegarkan meskipun tersedia waktu dan kesempatan yang cukup untuk tidur. Insomnia "
            "kronis didefinisikan sebagai gejala yang terjadi setidaknya 3 malam per minggu selama "
            "lebih dari 1 bulan."
        ),
        pdf_pages=(41,),
    ),
    MockFixture(
        patterns=(re.compile(r"\brem\b", re.I), re.compile(r"\bnon-?rem\b", re.I)),
        text=(
            "Panduan NIH (revisi 2011) membagi tidur menjadi dua jenis dasar: tidur non-REM "
            "(terdiri dari tahap 1 ringan, tahap 2 dengan perlambatan gelombang otak, dan tahap 3 "
            "tidur dalam/restoratif) serta tidur REM (rapid eye movement) di mana mata bergerak cepat "
            "dan sebagian besar mimpi terjadi. Menjelang pagi, durasi tidur REM cenderung memanjang "
            "sementara tahap 3 non-REM semakin singkat."
        ),
        pdf_pages=(10, 11, 12),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:kafein|kopi)\b", re.I),),
        text=(
            "Dalam panduan NIH (revisi 2011), kafein pada kopi, teh, atau kola menghalangi reseptor "
            "sel bagi adenosin (zat pemicu rasa kantuk di otak) sehingga tubuh tidak merasakan kantuk. "
            "Efek kafein dapat bertahan hingga 6–8 jam, sehingga minum kopi pada sore hari dapat "
            "membuat Anda sulit tertidur di malam hari."
        ),
        pdf_pages=(31, 33),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:sleep apnea|apnea|cpap|mengorok|mendengkur)\b", re.I),),
        text=(
            "Sleep apnea adalah gangguan ketika pernapasan berhenti singkat berulang kali saat tidur "
            "karena aliran udara ke paru-paru terhambat. Dengkuran keras yang sering dapat menjadi "
            "salah satu tandanya, namun tidak semua orang yang mendengkur mengalami sleep apnea. "
            "Penanganan yang dibahas meliputi perubahan kebiasaan dan perangkat CPAP (Continuous "
            "Positive Airway Pressure) atas arahan dokter."
        ),
        pdf_pages=(36, 44, 48),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:sleep hygiene|kebersihan tidur)\b", re.I),),
        text=(
            "Dalam panduan NIH (revisi 2011), tips tidur sehat (sleep hygiene) mencakup jadwal "
            "tidur-bangun yang konsisten, menghindari kafein, nikotin, dan alkohol menjelang tidur, "
            "melakukan relaksasi sebelum tidur, serta menjaga kamar tidur tetap gelap, tenang, dan sejuk."
        ),
        pdf_pages=(33, 34, 35),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:cahaya|jam biologis|melatonin)\b", re.I),),
        text=(
            "Panduan NIH menjelaskan bahwa cahaya merupakan sinyal utama yang memengaruhi jam "
            "biologis (suprachiasmatic nucleus) dalam mengatur pelepasan hormon melatonin oleh "
            "kelenjar pineal sehingga tubuh mengantuk saat gelap dan terjaga saat terang."
        ),
        pdf_pages=(13, 14, 15),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:utang tidur|akhir pekan)\b", re.I),),
        text=(
            "Menurut panduan NIH (revisi 2011), tidur lebih lama di akhir pekan hanya dapat "
            "mengompensasi sebagian utang tidur jangka pendek dan tidak sepenuhnya memulihkan "
            "dampak kurang tidur kronis atau mengembalikan kewaspadaan secara optimal."
        ),
        pdf_pages=(27, 29, 30),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:tidur dalam|deep sleep)\b", re.I),),
        text=(
            "Tidur dalam merujuk pada tahap 3 tidur non-REM yang ditandai gelombang otak sangat "
            "lambat (gelombang Delta). Tahap ini bersifat restoratif dan paling sulit dibangunkan."
        ),
        pdf_pages=(10, 11, 12),
    ),
    MockFixture(
        patterns=(re.compile(r"\b(?:sleep diary|jurnal tidur)\b", re.I),),
        text=(
            "Sleep diary membantu Anda mencatat kualitas dan kuantitas tidur selama sekitar satu "
            "minggu sebelum berkonsultasi dengan dokter. Pada pagi hari dicatat tanggal, jam tidur, "
            "jam bangun, lama tidur, jumlah terbangun, lama waktu hingga tertidur, obat malam, dan "
            "tingkat kesegaran; sedangkan malam hari mencatat kafein, alkohol, tidur siang, olahraga, "
            "dan rasa kantuk di siang hari."
        ),
        pdf_pages=(59, 60),
    ),
]


def build_retrieval_query(question: str, history: list[ChatHistoryItem]) -> str:
    base_parts: list[str] = []
    if history and (FOLLOW_UP_MARKER_RE.search(question) or len(question.split()) <= 5):
        prev_user_msgs = [h.content for h in history if h.role == "user"]
        if prev_user_msgs:
            base_parts.append(prev_user_msgs[-1])
    base_parts.append(question)
    combined = " ".join(base_parts)

    alias_terms: list[str] = []
    for pattern, english_hint in BILINGUAL_QUERY_ALIASES:
        if pattern.search(combined):
            alias_terms.append(english_hint)

    if alias_terms:
        return f"{combined} ({'; '.join(alias_terms)})"
    return combined


def build_chunk_excerpt(text: str, max_chars: int = 280) -> str:
    clean = " ".join(text.split())
    if len(clean) <= max_chars:
        return clean
    cut = clean[:max_chars].rsplit(" ", 1)[0].strip()
    return f"{cut}…"


def build_sources_from_chunks(chunks: list[ChunkRecord]) -> list[ChatSource]:
    return [
        ChatSource(
            id=c.chunkId,
            title=SOURCE_TITLE,
            pdfPage=c.pdfPage,
            printedPage=c.printedPage,
            section=c.section,
            excerpt=build_chunk_excerpt(c.text),
        )
        for c in chunks
    ]


def validate_model_output(
    output: GeminiStructuredOutput,
    retrieved_chunks: list[ChunkRecord],
    request_id: str,
    mode: str = "live",
) -> ChatResponse:
    allowed_map = {c.chunkId: c for c in retrieved_chunks}

    if output.outcome == "outside_scope":
        msg = (output.message or "").strip() or OUTSIDE_SCOPE_MESSAGE
        if RAW_URL_RE.search(msg):
            raise UpstreamValidationError("Model output contained a raw URL.")
        return ChatResponse(
            requestId=request_id,
            mode="live" if mode == "live" else "mock",
            outcome="outside_scope",
            blocks=[],
            sources=[],
            message=msg,
        )

    if output.outcome == "clarification":
        msg = (output.message or "").strip() or CLARIFICATION_MESSAGE
        if RAW_URL_RE.search(msg):
            raise UpstreamValidationError("Model output contained a raw URL.")
        return ChatResponse(
            requestId=request_id,
            mode="live" if mode == "live" else "mock",
            outcome="clarification",
            blocks=[],
            sources=[],
            message=msg,
        )

    if not output.blocks:
        raise UpstreamValidationError("Model returned outcome=answered with empty blocks.")

    validated_blocks: list[ChatBlock] = []
    used_chunk_ids_ordered: list[str] = []
    seen_chunk_ids: set[str] = set()

    for block in output.blocks[:4]:
        text = block.text.strip()
        if not text:
            raise UpstreamValidationError("Model returned an empty answer block.")
        if RAW_URL_RE.search(text):
            raise UpstreamValidationError("Model answer block contained an unverified URL.")
        if UNSAFE_ADVICE_RE.search(text):
            raise UpstreamValidationError("Model answer block violated medical safety rules.")
        if not block.chunkIds:
            raise UpstreamValidationError("Model answer block had no chunkIds.")

        block_sids: list[str] = []
        for cid in block.chunkIds:
            if cid not in allowed_map:
                raise UpstreamValidationError(f"Model cited unknown or unretrieved chunkId: {cid}")
            if cid not in block_sids:
                block_sids.append(cid)
            if cid not in seen_chunk_ids:
                seen_chunk_ids.add(cid)
                used_chunk_ids_ordered.append(cid)

        validated_blocks.append(ChatBlock(text=text, sourceIds=block_sids))

    used_chunks = [allowed_map[cid] for cid in used_chunk_ids_ordered]
    return ChatResponse(
        requestId=request_id,
        mode="live" if mode == "live" else "mock",
        outcome="answered",
        blocks=validated_blocks,
        sources=build_sources_from_chunks(used_chunks),
    )


def load_fallback_chunks_for_mock(settings: Settings) -> list[ChunkRecord]:
    # Try bundle chunks.jsonl first, then extract_audit preview, then canonical PDF.
    for candidate in (
        settings.rag_artifact_dir / "chunks.jsonl",
        Path("artifacts/extract_audit/chunks_preview.jsonl"),
    ):
        if candidate.exists():
            records: list[ChunkRecord] = []
            with candidate.open("r", encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        records.append(ChunkRecord.model_validate_json(line))
            if records:
                return records

    for pdf_candidate in (
        Path("../../healthy_sleep.pdf"),
        Path("healthy_sleep.pdf"),
        Path("../web/public/sources/healthy_sleep.pdf"),
    ):
        if pdf_candidate.exists():
            chunks, _audit = extract_corpus(pdf_candidate)
            return chunks

    return [
        ChunkRecord(
            chunkId="nih-healthy-sleep-2011:p007:c01",
            sourceId="nih-healthy-sleep-2011",
            pdfPage=7,
            printedPage=1,
            section="Introduction",
            kind="main",
            text="Sleep is vital to your well-being and occupies about one-third of your time.",
        )
    ]


class RagEngine:
    def __init__(
        self,
        *,
        settings: Settings,
        bundle: LoadedBundle | None = None,
        embedding_provider: EmbeddingProvider | None = None,
        genai_client: genai.Client | None = None,
        mock_chunks: list[ChunkRecord] | None = None,
    ) -> None:
        self.settings = settings
        self.bundle = bundle
        self.embedding_provider = embedding_provider
        self.genai_client = genai_client
        self._mock_chunks_by_page: dict[int, list[ChunkRecord]] = {}

        chunks_source = bundle.chunks if bundle else (mock_chunks or [])
        for chunk in chunks_source:
            self._mock_chunks_by_page.setdefault(chunk.pdfPage, []).append(chunk)

    def _run_mock(
        self,
        question: str,
        history: list[ChatHistoryItem],
        request_id: str,
    ) -> ChatResponse:
        combined = build_retrieval_query(question, history)
        matched_fixture: MockFixture | None = None
        for fixture in MOCK_FIXTURES:
            if any(p.search(combined) for p in fixture.patterns):
                matched_fixture = fixture
                break

        if matched_fixture is None:
            # Generic sleep keywords fall back to Introduction page 7; unknown topics -> outside_scope.
            if re.search(r"\b(?:tidur|sleep|ngantuk|kantuk|mimpi|lelah)\b", combined, re.I):
                matched_fixture = MockFixture(
                    patterns=(),
                    text=(
                        "Dalam mode demo, sistem menampilkan ringkasan pengantar dari panduan NIH "
                        "Your Guide to Healthy Sleep (revisi 2011) yang membahas pentingnya tidur, "
                        "tahapan tidur, gangguan tidur, serta tips tidur sehat. Jalankan mode live "
                        "dengan indeks FAISS dan Gemini API untuk jawaban spesifik topik ini."
                    ),
                    pdf_pages=(7,),
                )
            else:
                return ChatResponse(
                    requestId=request_id,
                    mode="mock",
                    outcome="outside_scope",
                    blocks=[],
                    sources=[],
                    message=OUTSIDE_SCOPE_MESSAGE,
                )

        chosen_chunks: list[ChunkRecord] = []
        for pno in matched_fixture.pdf_pages:
            page_chunks = self._mock_chunks_by_page.get(pno, [])
            main_only = [c for c in page_chunks if c.kind == "main"]
            pick = main_only[0] if main_only else (page_chunks[0] if page_chunks else None)
            if pick:
                chosen_chunks.append(pick)

        if not chosen_chunks:
            chosen_chunks = [
                ChunkRecord(
                    chunkId="nih-healthy-sleep-2011:p007:c01",
                    sourceId="nih-healthy-sleep-2011",
                    pdfPage=7,
                    printedPage=1,
                    section="Introduction",
                    kind="main",
                    text="Introduction to Your Guide to Healthy Sleep.",
                )
            ]

        return ChatResponse(
            requestId=request_id,
            mode="mock",
            outcome="answered",
            blocks=[
                ChatBlock(
                    text=matched_fixture.text,
                    sourceIds=[c.chunkId for c in chosen_chunks],
                )
            ],
            sources=build_sources_from_chunks(chosen_chunks),
        )

    def retrieve_for_query(
        self,
        question: str,
        history: list[ChatHistoryItem],
    ) -> tuple[str, list[RetrievedChunk]]:
        if self.bundle is None or self.embedding_provider is None:
            raise UpstreamServiceError("RAG bundle or embedding provider is not initialized.")
        query_text = build_retrieval_query(question, history)
        qvec = self.embedding_provider.embed_query(query_text)
        hits = self.bundle.search(qvec, top_k=self.settings.rag_top_k, prefer_main=True)
        return query_text, hits

    def _call_gemini(
        self,
        question: str,
        history: list[ChatHistoryItem],
        retrieved_chunks: list[ChunkRecord],
    ) -> GeminiStructuredOutput:
        if self.genai_client is None:
            raise UpstreamServiceError("Gemini client is not initialized.")

        # Build bounded context string from up to 4 unique chunks (newest question + optional prev user question)
        context_parts: list[str] = []
        used_chars = 0
        for chunk in retrieved_chunks[:4]:
            header = (
                f"[chunkId={chunk.chunkId} | pdfPage={chunk.pdfPage} | "
                f"printedPage={chunk.printedPage} | section={chunk.section or 'N/A'}]"
            )
            block_str = f"{header}\n{chunk.text}"
            if used_chars + len(block_str) > self.settings.rag_max_context_chars and context_parts:
                break
            context_parts.append(block_str)
            used_chars += len(block_str)

        prior_user_qs = [h.content for h in history if h.role == "user"][-2:]
        history_note = (
            "Konteks pertanyaan pengguna sebelumnya (hanya untuk memahami rujukan kata ganti):\n"
            + "\n".join(f"- {q}" for q in prior_user_qs)
            + "\n\n"
            if prior_user_qs
            else ""
        )

        prompt = (
            f"{history_note}"
            f"Pertanyaan pengguna saat ini:\n{question}\n\n"
            f"Potongan konteks resmi dari healthy_sleep.pdf (NIH 2011):\n\n"
            + "\n\n---\n\n".join(context_parts)
        )

        response = None
        for attempt in range(2):
            try:
                response = self.genai_client.models.generate_content(
                    model=self.settings.gemini_chat_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_INSTRUCTION,
                        temperature=0.1,
                        response_mime_type="application/json",
                        response_schema=GeminiStructuredSchema,
                        http_options=types.HttpOptions(
                            timeout=int(self.settings.rag_request_timeout_seconds * 1000)
                        ),
                    ),
                )
                break
            except Exception as exc:
                msg = str(exc)
                if ("503" in msg or "UNAVAILABLE" in msg) and attempt == 0:
                    time.sleep(2.0)
                    continue
                if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
                    raise UpstreamRateLimitError("Rate limited by Gemini API") from exc
                if "timeout" in msg.lower() or "timed out" in msg.lower() or "DEADLINE_EXCEEDED" in msg:
                    raise UpstreamTimeoutError("Gemini API request timed out") from exc
                raise UpstreamServiceError(f"Gemini API error: {type(exc).__name__}") from exc

        parsed: Any = getattr(response, "parsed", None)
        if isinstance(parsed, GeminiStructuredOutput):
            return parsed
        if isinstance(parsed, GeminiStructuredSchema):
            return GeminiStructuredOutput.model_validate(parsed.model_dump())

        raw_text = getattr(response, "text", None) or ""
        if not raw_text.strip():
            raise UpstreamValidationError("Empty response from Gemini.")
        try:
            return GeminiStructuredOutput.model_validate_json(raw_text)
        except Exception as exc:
            raise UpstreamValidationError(f"Invalid JSON schema from Gemini: {exc}") from exc

    def answer(
        self,
        question: str,
        history: list[ChatHistoryItem],
        request_id: str,
    ) -> ChatResponse:
        guard = evaluate_local_guards(question, history)
        if guard is not None:
            return ChatResponse(
                requestId=request_id,
                mode=self.settings.rag_mode,
                outcome=guard.outcome,
                blocks=[],
                sources=[],
                message=guard.message,
            )

        if self.settings.rag_mode == "mock":
            return self._run_mock(question, history, request_id)

        _query_text, hits = self.retrieve_for_query(question, history)
        if not hits or max(h.score for h in hits) < self.settings.rag_similarity_threshold:
            return ChatResponse(
                requestId=request_id,
                mode="live",
                outcome="outside_scope",
                blocks=[],
                sources=[],
                message=OUTSIDE_SCOPE_MESSAGE,
            )

        retrieved_chunks = [h.chunk for h in hits[:4]]
        raw_output = self._call_gemini(question, history, retrieved_chunks)
        return validate_model_output(
            raw_output,
            retrieved_chunks=retrieved_chunks,
            request_id=request_id,
            mode="live",
        )


def create_live_embedding_provider(settings: Settings) -> GeminiEmbeddingProvider:
    return GeminiEmbeddingProvider(
        api_key=settings.gemini_api_key,
        model_name=settings.gemini_embedding_model,
        dim=settings.gemini_embedding_dim,
        doc_format=settings.gemini_embedding_doc_format,
        query_format=settings.gemini_embedding_query_format,
    )
