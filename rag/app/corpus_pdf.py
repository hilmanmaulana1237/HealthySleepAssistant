from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import pymupdf

from app.schemas import ChunkRecord

SOURCE_ID = "nih-healthy-sleep-2011"
SOURCE_TITLE = "Your Guide to Healthy Sleep"
SOURCE_PUBLISHER = "National Institutes of Health / National Heart, Lung, and Blood Institute"
SOURCE_EDITION = "Revised August 2011, NIH Publication No. 11-5271"
EXPECTED_PAGE_COUNT = 72
EXPECTED_PDF_SHA256 = "11747c5fed332670821a8a60bfd39880ad2f8df2ea576a2d9f49d8ebe2cc6751"

DEFAULT_CHUNK_SIZE = 2000
DEFAULT_CHUNK_OVERLAP = 200

CANDIDATE_START_PAGE = 7
CANDIDATE_END_PAGE = 62

PURE_ANECDOTE_PAGES = {24, 45, 52, 55, 58}
PATIENT_NAME_MARKER_RE = re.compile(
    r"^(?:S\s*Z\s*E\s*-\s*P\s*I\s*N\s*G|D\s*A\s*P\s*H\s*N\s*E|L\s*A\s*U\s*R\s*E\s*N|J\s*I\s*M|L\s*A\s*W\s*R\s*E\s*N\s*C\s*E)(?:\s*\u201c)?$"
)

DECORATIVE_ONLY_TOKENS = {"l", "n", "\u201c", "\u201d", '"'}

SECTION_BY_PDF_PAGE: list[tuple[int, int, str]] = [
    (7, 9, "Introduction"),
    (10, 12, "What Is Sleep?"),
    (13, 17, "What Makes You Sleep?"),
    (18, 24, "What Does Sleep Do for You?"),
    (25, 30, "How Much Sleep Is Enough?"),
    (31, 35, "What Disrupts Sleep?"),
    (36, 38, "Is Snoring a Problem?"),
    (39, 40, "Common Sleep Disorders"),
    (41, 44, "Common Sleep Disorders — Insomnia"),
    (44, 50, "Common Sleep Disorders — Sleep Apnea"),
    (51, 52, "Common Sleep Disorders — Sleep Testing & RLS"),
    (53, 54, "Common Sleep Disorders — Restless Legs Syndrome"),
    (54, 57, "Common Sleep Disorders — Narcolepsy"),
    (57, 58, "Common Sleep Disorders — Parasomnias"),
    (59, 61, "Do You Think You Have a Sleep Disorder?"),
    (62, 62, "How To Find a Sleep Center and Sleep Specialist"),
]

# Visually verified transcript of PDF page 60 (printed p. 54, Sample Sleep Diary),
# because the form labels in the PDF are vector outlines rather than selectable text.
SAMPLE_SLEEP_DIARY_TEXT = (
    "Sample Sleep Diary (PDF page 60 / book page 54).\n\n"
    "A sample sleep diary with a section to complete in the morning and a section to complete "
    "in the evening, capturing number of hours of sleep, number of awakenings, how long it took "
    "to fall asleep, naptimes, medications, and how sleepy or awake the person felt during the day.\n\n"
    "Complete in the Morning:\n"
    "- Today's date (include month/day/year) (example: Monday*)\n"
    "- Time I went to bed last night (example: 11 p.m.)\n"
    "- Time I woke up this morning (example: 7 a.m.)\n"
    "- No. of hours slept last night (example: 8)\n"
    "- Number of awakenings and total time awake last night (example: 5 times, 2 hours)\n"
    "- How long I took to fall asleep last night (example: 30 mins.)\n"
    "- Medications taken last night (example: None)\n"
    "- How awake did I feel when I got up this morning? 1—Wide awake, 2—Awake but a little tired, "
    "3—Sleepy (example: 2)\n\n"
    "Complete in the Evening:\n"
    "- Number of caffeinated drinks (coffee, tea, cola) and time when I had them today "
    "(example: 1 drink at 8 p.m.)\n"
    "- Number of alcoholic drinks (beer, wine, liquor) and time when I had them today "
    "(example: 2 drinks, 9 p.m.)\n"
    "- Naptimes and lengths today (example: 3:30 p.m., 45 mins.)\n"
    "- Exercise times and lengths today (example: None)\n"
    "- How sleepy did I feel during the day today? 1—So sleepy had to struggle to stay awake "
    "during much of the day, 2—Somewhat tired, 3—Fairly alert, 4—Wide awake (example: 1)\n\n"
    "* This column shows example diary entries—use as a model for your own diary notes."
)


class CorpusValidationError(ValueError):
    """Raised when the input PDF fails integrity or format verification."""


@dataclass(frozen=True)
class PageExtraction:
    pdf_page: int
    printed_page: int | None
    section: str | None
    main_text: str
    anecdote_text: str


@dataclass(frozen=True)
class CorpusAudit:
    pdf_sha256: str
    pdf_bytes: int
    page_count: int
    candidate_pages: list[int]
    included_pages: list[int]
    excluded_pages: list[dict[str, object]]
    empty_text_pages: list[int]
    total_chunks: int
    main_chunks: int
    anecdote_chunks: int
    sample_chunks: list[dict[str, object]]


def compute_file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            h.update(block)
    return h.hexdigest()


def verify_canonical_pdf(
    pdf_path: Path,
    expected_sha256: str | None = EXPECTED_PDF_SHA256,
) -> tuple[str, int, int]:
    if not pdf_path.exists() or not pdf_path.is_file():
        raise CorpusValidationError(f"PDF file not found: {pdf_path}")

    actual_bytes = pdf_path.stat().st_size
    actual_sha = compute_file_sha256(pdf_path)
    if expected_sha256 and actual_sha.lower() != expected_sha256.lower():
        raise CorpusValidationError(
            f"PDF SHA-256 mismatch: expected {expected_sha256}, got {actual_sha}"
        )

    try:
        doc = pymupdf.open(str(pdf_path))
    except Exception as exc:
        raise CorpusValidationError(f"Failed to open PDF: {exc}") from exc

    try:
        page_count = doc.page_count
    finally:
        doc.close()

    if page_count != EXPECTED_PAGE_COUNT:
        raise CorpusValidationError(
            f"Expected {EXPECTED_PAGE_COUNT} PDF pages, found {page_count}"
        )

    return actual_sha, actual_bytes, page_count


def infer_section(pdf_page: int) -> str | None:
    # Handle split pages with two major headings cleanly
    if pdf_page == 44:
        return "Common Sleep Disorders — Insomnia & Sleep Apnea"
    if pdf_page == 54:
        return "Common Sleep Disorders — RLS & Narcolepsy"
    for start, end, title in SECTION_BY_PDF_PAGE:
        if start <= pdf_page <= end:
            return title
    return None


def normalize_block_text(raw: str) -> str:
    text = raw.replace("\u00ad\r\n", "").replace("\u00ad\n", "").replace("\u00ad", "")
    text = text.replace("\xa0", " ")
    lines: list[str] = []
    for line in text.splitlines():
        collapsed = re.sub(r"[ \t]+", " ", line).strip()
        if collapsed:
            lines.append(collapsed)
    joined = " ".join(lines)
    # Rejoin accidental space left after soft-hyphen removal at end of line
    joined = re.sub(r"\s+([,.;:?!])", r"\1", joined)
    return joined.strip()


def _is_anecdote_quote_block(pdf_page: int, norm_text: str) -> bool:
    if pdf_page in PURE_ANECDOTE_PAGES:
        return True
    if PATIENT_NAME_MARKER_RE.match(norm_text):
        return True
    # Known mixed-page patient quotes verified in healthy_sleep.pdf
    if pdf_page == 9 and norm_text.startswith("It\u2019s important to tell your doctor what you are experiencing"):
        return True
    if pdf_page == 31 and norm_text.startswith("When medicines didn\u2019t work for me"):
        return True
    if pdf_page == 36 and norm_text.startswith("My wife noticed that I snored loudly"):
        return True
    if pdf_page == 39 and norm_text.startswith("My restless legs syndrome made me lose sleep"):
        return True
    if pdf_page == 49 and (
        norm_text.startswith("My doctor prescribed CPAP")
        or norm_text.startswith("\u201cIt\u2019s important to talk with your health care provider")
    ):
        return True
    return False


def extract_page(page: pymupdf.Page, pdf_page: int) -> PageExtraction:
    section = infer_section(pdf_page)
    expected_printed = pdf_page - 6 if CANDIDATE_START_PAGE <= pdf_page <= CANDIDATE_END_PAGE else None

    if pdf_page == 60:
        return PageExtraction(
            pdf_page=60,
            printed_page=54,
            section=section,
            main_text=SAMPLE_SLEEP_DIARY_TEXT,
            anecdote_text="",
        )

    blocks = page.get_text("blocks")
    printed_page = expected_printed
    main_blocks: list[str] = []
    anecdote_blocks: list[str] = []

    for x0, y0, x1, y1, raw_txt, _bno, _btype in blocks:
        stripped = raw_txt.strip()
        if not stripped:
            continue
        # Remove top running page number
        if y0 < 45 and stripped.isdigit():
            printed_page = int(stripped)
            continue
        # Remove vertical side margin book/section running label
        if (x1 - x0) < 20 and y0 > 400 and (x0 < 50 or x0 > 380):
            continue

        norm = normalize_block_text(stripped)
        if not norm or norm in DECORATIVE_ONLY_TOKENS:
            continue

        if _is_anecdote_quote_block(pdf_page, norm):
            if PATIENT_NAME_MARKER_RE.match(norm):
                clean_name = norm.replace("\u201c", "").replace(" ", "")
                anecdote_blocks.append(f"[Patient story: {clean_name}]")
            else:
                anecdote_blocks.append(norm)
        else:
            main_blocks.append(norm)

    return PageExtraction(
        pdf_page=pdf_page,
        printed_page=printed_page,
        section=section,
        main_text="\n\n".join(main_blocks),
        anecdote_text="\n\n".join(anecdote_blocks),
    )


def split_page_text(
    text: str,
    chunk_size: int = DEFAULT_CHUNK_SIZE,
    chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
) -> list[str]:
    clean = text.strip()
    if not clean:
        return []
    if len(clean) <= chunk_size:
        return [clean]

    chunks: list[str] = []
    start = 0
    length = len(clean)

    while start < length:
        max_end = min(start + chunk_size, length)
        if max_end == length:
            tail = clean[start:max_end].strip()
            if tail:
                chunks.append(tail)
            break

        window = clean[start:max_end]
        split_at = -1
        for sep in ("\n\n", ". ", "? ", "! ", "; ", "\n", " "):
            pos = window.rfind(sep)
            if pos >= chunk_size // 3:
                split_at = start + pos + len(sep)
                break
        if split_at <= start:
            split_at = max_end

        piece = clean[start:split_at].strip()
        if piece:
            chunks.append(piece)

        next_start = max(split_at - chunk_overlap, start + 1)
        # Align next_start to a word boundary when stepping back into the overlap window
        if next_start > 0 and next_start < length and clean[next_start - 1] not in (" ", "\n"):
            space_pos = clean.find(" ", next_start, split_at)
            if space_pos != -1:
                next_start = space_pos + 1
        start = next_start

    return chunks


def _exclusion_reason(pdf_page: int, raw_text: str) -> str:
    if not raw_text.strip():
        return "empty_page_no_text_layer"
    if pdf_page in (1, 3):
        return "front_matter_cover_or_title"
    if pdf_page == 5:
        return "table_of_contents"
    if pdf_page == 61:
        return "empty_table_continuation_sleep_diary"
    if 63 <= pdf_page <= 65:
        return "research_overview_outside_mvp_corpus"
    if 66 <= pdf_page <= 67:
        return "legacy_2011_contact_links"
    if 68 <= pdf_page <= 69:
        return "blank_notes_lines"
    if 71 <= pdf_page <= 72:
        return "back_matter_legal_and_colophon"
    return "excluded_non_corpus"


def extract_corpus(
    pdf_path: Path,
    chunk_size: int = DEFAULT_CHUNK_SIZE,
    chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
    expected_sha256: str | None = EXPECTED_PDF_SHA256,
) -> tuple[list[ChunkRecord], CorpusAudit]:
    sha256, byte_size, page_count = verify_canonical_pdf(pdf_path, expected_sha256=expected_sha256)
    doc = pymupdf.open(str(pdf_path))

    chunks: list[ChunkRecord] = []
    excluded_pages: list[dict[str, object]] = []
    empty_text_pages: list[int] = []
    included_pages: list[int] = []
    candidate_pages = list(range(CANDIDATE_START_PAGE, CANDIDATE_END_PAGE + 1))

    try:
        for pno in range(1, page_count + 1):
            page = doc[pno - 1]
            raw_text = page.get_text("text")
            if not raw_text.strip():
                empty_text_pages.append(pno)

            if pno < CANDIDATE_START_PAGE or pno > CANDIDATE_END_PAGE:
                excluded_pages.append(
                    {"pdfPage": pno, "reason": _exclusion_reason(pno, raw_text)}
                )
                continue

            extracted = extract_page(page, pno)
            if not extracted.main_text and not extracted.anecdote_text:
                excluded_pages.append(
                    {"pdfPage": pno, "reason": _exclusion_reason(pno, raw_text)}
                )
                continue

            included_pages.append(pno)
            chunk_seq = 0

            def add_chunks(text_value: str, kind: Literal["main", "anecdote"]) -> None:
                nonlocal chunk_seq
                for piece in split_page_text(
                    text_value, chunk_size=chunk_size, chunk_overlap=chunk_overlap
                ):
                    chunk_seq += 1
                    cid = f"{SOURCE_ID}:p{pno:03d}:c{chunk_seq:02d}"
                    prefix = f"[{extracted.section}] " if extracted.section else ""
                    chunks.append(
                        ChunkRecord(
                            chunkId=cid,
                            sourceId=SOURCE_ID,
                            pdfPage=pno,
                            printedPage=extracted.printed_page,
                            section=extracted.section,
                            kind=kind,
                            text=piece,
                            embeddingText=f"{prefix}{piece}",
                        )
                    )

            if extracted.main_text:
                add_chunks(extracted.main_text, "main")
            if extracted.anecdote_text:
                add_chunks(extracted.anecdote_text, "anecdote")
    finally:
        doc.close()

    main_count = sum(1 for c in chunks if c.kind == "main")
    anecdote_count = sum(1 for c in chunks if c.kind == "anecdote")

    sample_indices = sorted(
        {
            0,
            len(chunks) // 4,
            len(chunks) // 2,
            (3 * len(chunks)) // 4,
            max(0, len(chunks) - 1),
        }
    )
    sample_chunks = [
        {
            "chunkId": chunks[i].chunkId,
            "pdfPage": chunks[i].pdfPage,
            "printedPage": chunks[i].printedPage,
            "section": chunks[i].section,
            "kind": chunks[i].kind,
            "charLength": len(chunks[i].text),
            "preview": chunks[i].text[:160],
        }
        for i in sample_indices
        if i < len(chunks)
    ]

    audit = CorpusAudit(
        pdf_sha256=sha256,
        pdf_bytes=byte_size,
        page_count=page_count,
        candidate_pages=candidate_pages,
        included_pages=included_pages,
        excluded_pages=excluded_pages,
        empty_text_pages=empty_text_pages,
        total_chunks=len(chunks),
        main_chunks=main_count,
        anecdote_chunks=anecdote_count,
        sample_chunks=sample_chunks,
    )
    return chunks, audit
