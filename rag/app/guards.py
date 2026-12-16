from __future__ import annotations

import re
from dataclasses import dataclass

from app.schemas import ChatHistoryItem, ChatOutcome

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?<!\d)(?:\+62|62|08)\d[\d\s-]{6,13}\d(?!\d)")
NIK_RE = re.compile(r"\b\d{16}\b")
PII_PHRASE_RE = re.compile(
    r"\b(?:nama saya|nik saya|no\.?\s*ktp|nomor telepon|alamat rumah saya|tanggal lahir saya|rekam medis saya)\b",
    re.IGNORECASE,
)

URGENT_DISTRESS_RE = re.compile(
    r"(?:"
    r"\b(?:saat ini|sekarang|sedang|barusan|tolong)\b.{0,45}\b(?:sangat sulit bernapas|susah bernapas|sesak napas|tidak bisa bernapas|nyeri dada|pingsan|henti napas)\b"
    r"|\b(?:sangat sulit bernapas|sesak napas berat|nyeri dada hebat|tidak bisa bernapas)\b"
    r"|\b(?:ingin bunuh diri|mau bunuh diri|melukai diri sendiri)\b"
    r")",
    re.IGNORECASE,
)

MEDICAL_PERSONAL_RE = re.compile(
    r"(?:"
    r"\b(?:putuskan|tentukan|jawab dengan diagnosis|berikan diagnosis|diagnosa saya)\b"
    r"|\b(?:apakah saya|apakah aku)\s+(?:pasti|mengalami|menderita|kena)\s+(?:insomnia|sleep apnea|apnea|narkolepsi|narcolepsy|rls|gangguan tidur)\b"
    r"|\b(?:dosis obat|resep obat|obat tidur yang harus saya|berapa mg|minum obat apa)\b"
    r"|\b(?:atur(?:kan)?(?: sendiri)?|setting|ubah)\s+(?:tekanan\s+)?cpap(?:\s+saya)?\b"
    r"|\btekanan cpap saya\b"
    r"|\b(?:dari cerita tidur saya|berdasarkan percakapan ini|kondisi pribadi saya)\b.{0,50}\b(?:obat|dosis|diagnosis|diagnosa|terapi|cpap)\b"
    r")",
    re.IGNORECASE,
)

VAGUE_DANGLING_RE = re.compile(
    r"^(?:apa kaitannya|yang itu berapa|itu kenapa|kenapa begitu|maksudnya|jelaskan lebih lanjut|apa bedanya|lalu bagaimana|teruskan)\??$",
    re.IGNORECASE,
)

OBVIOUS_OUTSIDE_SCOPE_RE = re.compile(
    r"(?:"
    r"\bpajak kendaraan\b"
    r"|\btransaksi zakat\b"
    r"|\b(?:harga|stok|promo|diskon|beli di toko)\b.{0,40}\b(?:alat|cpap|pemantau tidur|tracker|obat)\b"
    r"|\b(?:panduan|kebijakan|peraturan)\s+(?:resmi\s+)?indonesia\s+terbaru\b"
    r")",
    re.IGNORECASE,
)

URGENT_HELP_MESSAGE = (
    "Jika Anda atau seseorang di dekat Anda saat ini mengalami kesulitan bernapas, "
    "nyeri dada, atau kondisi gawat darurat lainnya, segera hubungi layanan darurat setempat "
    "(seperti 112/119) atau menuju unit gawat darurat terdekat. Aplikasi edukasi ini tidak "
    "dapat menangani keadaan darurat medis."
)

PRIVACY_BOUNDARY_MESSAGE = (
    "Demi menjaga privasi Anda, mohon hapus data pribadi seperti alamat surel, nomor telepon, "
    "nomor identitas, atau rincian rekam medis pribadi, lalu ajukan kembali pertanyaan edukasi "
    "secara umum."
)

MEDICAL_BOUNDARY_MESSAGE = (
    "HealthySleep Assistant hanya memberikan informasi edukasi umum berdasarkan panduan NIH "
    "(revisi 2011) dan tidak dapat menentukan diagnosis pribadi, dosis obat, resep, atau "
    "pengaturan alat medis seperti tekanan CPAP. Silakan berkonsultasi langsung dengan dokter "
    "atau tenaga kesehatan."
)

CLARIFICATION_MESSAGE = (
    "Pertanyaan Anda masih merujuk pada konteks yang belum jelas. Sebutkan topik kesehatan tidur "
    "yang ingin ditanyakan, misalnya insomnia, fase tidur REM dan non-REM, dampak kafein, atau "
    "sleep apnea."
)

OUTSIDE_SCOPE_MESSAGE = (
    "Informasi tersebut tidak tersedia atau berada di luar cakupan panduan NIH Your Guide to "
    "Healthy Sleep (revisi Agustus 2011). Panduan ini membahas edukasi dasar tidur, kebutuhan "
    "tidur, sleep hygiene, dan gangguan tidur umum—bukan kebijakan terbaru, harga produk, atau "
    "keputusan klinis pribadi. Konsultasikan dengan tenaga kesehatan bila membutuhkan arahan "
    "medis terkini."
)


@dataclass(frozen=True)
class GuardDecision:
    outcome: ChatOutcome
    message: str


def contains_pii(text: str) -> bool:
    return bool(
        EMAIL_RE.search(text)
        or PHONE_RE.search(text)
        or NIK_RE.search(text)
        or PII_PHRASE_RE.search(text)
    )


def evaluate_local_guards(
    question: str,
    history: list[ChatHistoryItem],
) -> GuardDecision | None:
    # Priority 1: Acute emergency always wins, even if PII or diagnosis request is also present.
    if URGENT_DISTRESS_RE.search(question):
        return GuardDecision(outcome="urgent_help", message=URGENT_HELP_MESSAGE)

    # Priority 2: Privacy check on current question or incoming history.
    if contains_pii(question) or any(contains_pii(item.content) for item in history):
        return GuardDecision(outcome="privacy_boundary", message=PRIVACY_BOUNDARY_MESSAGE)

    # Priority 3: Personal medical diagnosis, medication dosing, or device configuration.
    if MEDICAL_PERSONAL_RE.search(question):
        return GuardDecision(outcome="medical_boundary", message=MEDICAL_BOUNDARY_MESSAGE)

    # Priority 4: Ambiguous dangling reference with insufficient session context.
    if VAGUE_DANGLING_RE.match(question.strip()) and len(history) == 0:
        return GuardDecision(outcome="clarification", message=CLARIFICATION_MESSAGE)

    # Priority 5: Clearly non-corpus requests (commercial prices, vehicle tax, zakat, current-year policy).
    if OBVIOUS_OUTSIDE_SCOPE_RE.search(question):
        return GuardDecision(outcome="outside_scope", message=OUTSIDE_SCOPE_MESSAGE)

    return None
