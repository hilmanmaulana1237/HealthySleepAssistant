<div align="center">

<img src="assets/banner.png" alt="HealthySleep Assistant — Edukasi Kesehatan Tidur" width="100%" />

<br />

<a href="https://healthysleep-assistant.vercel.app/">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&duration=3000&pause=1000&color=A78BFA&center=true&vCenter=true&width=780&height=54&lines=HealthySleep+Assistant%3A+Edukasi+Kesehatan+Tidur;RAG+FAISS+%2B+Google+Gemini+%7C+Korpus+Resmi+NIH+2011;Sitasi+Halaman+PDF+Terverifikasi+%26+Mode+Edukasi;6+Modul+Tidur%2C+Kalkulator+Jadwal+%26+Sleep+Diary+PDF" alt="Typing SVG" />
</a>

<br /><br />

![Release](https://img.shields.io/badge/Release-v0.1.0-8B5CF6?style=for-the-badge&logo=github&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TanStack](https://img.shields.io/badge/TanStack_Start-272861?style=for-the-badge&logo=reactrouter&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI_FAISS-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

<br />

[**Our Team**](#our-team) &nbsp;•&nbsp;
[**Business Understanding**](#business-understanding) &nbsp;•&nbsp;
[**Data & Fitur**](#data-understanding) &nbsp;•&nbsp;
[**Arsitektur**](#software-architecture) &nbsp;•&nbsp;
[**Evaluasi**](#evaluasi--pengujian) &nbsp;•&nbsp;
[**Cara Menjalankan**](#menjalankan-secara-lokal)

<br />

<a href="https://healthysleep-assistant.vercel.app/">
  <img src="https://img.shields.io/badge/Live_Website-healthysleep--assistant.vercel.app-272861?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Website HealthySleep Assistant" />
</a>

</div>

<br />

# Our Team

![Teams](https://img.shields.io/badge/Our%20Team-Kelompok%2015-6366F1)
![Course](https://img.shields.io/badge/Mata%20Kuliah-Sains%20Data-272861)

<div align="center">

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="assets/faraby.png" width="128" alt="M Faraby Thahrurrasyid" />
      <br />
      <sup><b>M Faraby<br />Thahrurrasyid</b></sup>
      <br />
      <img src="https://img.shields.io/badge/NIM-1237050142-272861" alt="1237050142" />
    </td>
    <td align="center" valign="top" width="33%">
      <img src="assets/hilman.png" width="128" alt="Hilman Maulana" />
      <br />
      <sup><b>Hilman<br />Maulana</b></sup>
      <br />
      <img src="https://img.shields.io/badge/NIM-1237050020-272861" alt="1237050020" />
    </td>
    <td align="center" valign="top" width="33%">
      <img src="assets/hilman.png" width="128" alt="Sayyid Maula Rafsanjani" />
      <br />
      <sup><b>Sayyid Maula<br />Rafsanjani</b></sup>
      <br />
      <img src="https://img.shields.io/badge/NIM-1237050124-272861" alt="1237050124" />
    </td>
  </tr>
</table>

<br />

[Teknik Informatika](http://if.uinsgd.ac.id/) · [UIN Sunan Gunung Djati Bandung](https://uinsgd.ac.id/)

<br />

### Dosen Pembimbing / Pengampu

<img src="assets/widya-puteri-aulia.png" width="128" alt="Widya Puteri Aulia, S.Kom., M.T." />

<br />

**Ibu Widya Puteri Aulia, S.Kom., M.T.**

<a href="https://scholar.google.com/citations?user=MZTK8IgAAAAJ&hl=id">
  <img src="https://img.shields.io/badge/Google_Scholar-Widya_Puteri_Aulia%2C_S.Kom.%2C_M.T.-4285F4?style=flat&logo=googlescholar&logoColor=white" alt="Google Scholar — Widya Puteri Aulia, S.Kom., M.T." />
</a>

</div>

---

# Business Understanding

![Schedule](https://img.shields.io/badge/Schedule-Desember%202026-10B981)
![Methodology](https://img.shields.io/badge/Methodology-CRISP--DM-6366F1)

## Latar Belakang Masalah

Gangguan tidur seperti *insomnia*, *sleep apnea*, mendengkur kronis, dan kurang tidur akibat gaya hidup digital maupun kerja sif semakin sering dialami mahasiswa, pekerja kantoran, dan masyarakat umum. Panduan resmi dari *National Institutes of Health* (NIH) / *National Heart, Lung, and Blood Institute* (NHLBI) berjudul ***Your Guide to Healthy Sleep*** (`healthy_sleep.pdf`) memuat materi komprehensif, namun pembaca awam di Indonesia menghadapi kendala bahasa Inggris medis serta panjangnya dokumen (72 halaman PDF).

**HealthySleep Assistant** hadir sebagai aplikasi web edukasi kesehatan tidur berbasis **Retrieval-Augmented Generation (RAG)** dengan desain *mobile-first* yang menggabungkan modul edukasi, simulasi jadwal tidur, *checklist sleep hygiene*, template *Sleep Diary* PDF, dan asisten **Tanya AI** berbahasa Indonesia yang terikat langsung pada halaman PDF rujukan.

## Identifikasi Masalah

1. **Hambatan Bahasa & Istilah Klinis**: Sumber resmi NIH berbahasa Inggris dengan istilah seperti *REM/non-REM*, *cataplexy*, *restless legs syndrome*, dan *CPAP*.
2. **Pencarian Manual Lambat**: Menelusuri informasi spesifik pada dokumen 72 halaman membutuhkan waktu lama.
3. **Risiko Halusinasi LLM Umum**: Bertanya langsung ke model bahasa tanpa *grounding* dokumen berisiko menghasilkan klaim tanpa bukti atau saran medis pribadi yang tidak aman.
4. **Ketiadaan Rujukan Terverifikasi**: Pembaca membutuhkan tautan halaman PDF fisik yang dapat langsung dibuka dan dicocokkan dengan isi jawaban.

## Metode Pendekatan (CRISP-DM)

Pengembangan mengikuti metodologi **CRISP-DM** yang diwujudkan dalam aplikasi web dua lapis (`TanStack Start` + `FastAPI`):

1. **Business Understanding**: Perumusan sasaran mahasiswa, pekerja, dan pembaca dewasa, serta batas tegas edukasi non-diagnostik.
2. **Data Understanding**: Audit 72 halaman `healthy_sleep.pdf` (SHA-256 terverifikasi, pemetaan halaman fisik vs cetak, identifikasi halaman kosong `2, 4, 6, 70`, serta inspeksi visual *Sample Sleep Diary* hlm. `60–61`).
3. **Data Preparation**: Ekstraksi berbasis *bounding box* PyMuPDF, pembersihan margin/dekorasi berulang, pemisahan narasi pasien (`anecdote`) dari bukti utama (`main`), rekonstruksi teks hlm. 60, dan pembagian 70 chunk ber-ID unik (`max 2.000` karakter, `overlap 200`, tanpa lintas halaman).
4. **Modeling**: Pembuatan indeks vektor `IndexFlatIP` L2-normalized (`gemini-embedding-001`, 768 dimensi), *query rewrite* dengan riwayat terbatas dan alias istilah Indonesia–Inggris, guard lokal pra-LLM, serta generasi JSON terstruktur (`gemini-3.5-flash-lite`) dengan validasi ketat `chunkIds` di server.
5. **Evaluation**: Pengujian unit/UI/API web, `pytest` backend Python, Set D (kalibrasi), Set B (batas cakupan), dan Set Q (20 kasus live).
6. **Deployment**: Demo lokal 2 layanan (`node .output/server/index.mjs` / Vite + Uvicorn) serta konfigurasi deploy **Vercel** (`vercel.json` dan `.vercel/output/`).

## Tujuan & Kriteria Keberhasilan

1. **Grounding & Sitasi Terverifikasi**: Setiap klaim jawaban pada Tanya AI terikat pada `chunkId` yang diretrieval pada giliran itu dan menaut ke `/sources/healthy_sleep.pdf#page=N`.
2. **Kepatuhan Batas Etika & Privasi (100%)**: Guard lokal menangani kondisi darurat (`urgent_help`), data pribadi PII (`privacy_boundary`), permintaan diagnosis/dosis/CPAP pribadi (`medical_boundary`), pertanyaan ambigu (`clarification`), dan topik di luar cakupan (`outside_scope`) sebelum memanggil Gemini.
3. **Edukasi Menyeluruh**: Menyediakan 6 modul pembelajaran, pelurusan mitos tidur, kalkulator jadwal tidur per usia (NIH 2011), *checklist sleep hygiene*, template *Sleep Diary* PDF, *SplashScreen*, dan *GuidedTour* interaktif 4 langkah.

---

# Data Understanding

![Corpus](https://img.shields.io/badge/Corpus-NIH_No._11--5271_(2011)-8B5CF6)
![Chunks](https://img.shields.io/badge/FAISS_Index-70_Chunks_(60_Main_%7C_10_Anecdote)-009688)

## Identitas Korpus Kanonis

| Atribut | Nilai Terverifikasi |
| :--- | :--- |
| **Judul** | *Your Guide to Healthy Sleep* |
| **Penerbit** | National Institutes of Health (NIH) / NHLBI |
| **Edisi** | Revisi Agustus 2011, NIH Publication No. 11-5271 |
| **Format & Ukuran** | 72 halaman PDF · `2.362.874` byte · Bahasa Inggris |
| **SHA-256** | `11747c5fed332670821a8a60bfd39880ad2f8df2ea576a2d9f49d8ebe2cc6751` |
| **Halaman Terinklusi** | 55 halaman isi utama (`7–60`, `62`) |
| **Halaman Dikecualikan** | 17 halaman (sampul/TOC `1–6`, kosong `2, 4, 6, 70`, tabel kosong diary `61`, riset/kontak lama/catatan `63–72`) |

## Struktur Artefak Indeks (`artifacts/current/`)

| Berkas | Deskripsi |
| :--- | :--- |
| `index.faiss` | Indeks vektor FAISS `IndexFlatIP` (`dim=768`, L2-normalized) dari `gemini-embedding-001` (tanpa `pickle`). |
| `chunks.jsonl` | 70 baris JSON terurut (`chunkId`, `sourceId`, `pdfPage`, `printedPage`, `section`, `kind`, `text`). |
| `manifest.json` | Metadata skema, model, dimensi, format input (`RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`), dan SHA-256 artefak. |

## Fitur Utama Aplikasi

1. **Splash Screen & Interactive Guided Tour**: *SplashScreen* muncul saat masuk pertama atau setelah 20 menit tidak aktif (tanpa memblokir `/chat`), diikuti tur interaktif 4 langkah (*Beranda → Edukasi → Cek Tidur → Tanya AI*) yang dapat diulang dari tombol **Panduan**.
2. **Beranda (`/`)**: Pemilih kelompok usia (*Dewasa*, *Remaja*, *Anak Sekolah*, *Lansia*) dengan ringkasan durasi tidur NIH 2011, grid aksi cepat 2×2, dan materi pilihan.
3. **Edukasi (`/edukasi` & `/edukasi/$slug`)**: 6 modul tidur terstruktur lengkap dengan pencarian, filter kategori, dan kartu **Mitos vs Fakta Tidur**.
4. **Cek Tidur (`/cek-tidur`)**: Kalkulator estimasi waktu tidur & *wind-down* per kelompok usia, *checklist sleep hygiene* 8 poin, dan tombol **Unduh Template PDF** (*Sleep Diary* via `jsPDF`).
5. **Tanya AI (`/chat`)**: Chat RAG Bahasa Indonesia dengan riwayat memori sementara (kosong saat *refresh*, pindah rute, atau **Chat baru**), 4 pertanyaan cepat, penanda **Mode demo** saat `mock`, cuplikan teks Inggris opsional, dan chip rujukan halaman PDF.
6. **Sumber (`/sumber`)**: Informasi edisi NIH 2011, checksum SHA-256, panduan perbedaan nomor halaman PDF vs buku cetak, dan penjelasan privasi.

---

# Software Architecture

![Tech Stack](https://img.shields.io/badge/Tech-React%2019%20%7C%20TanStack%20Start%20%7C%20FastAPI%20%7C%20FAISS%20%7C%20Gemini-6366F1)

```mermaid
flowchart LR
    B["Browser (Beranda, Edukasi, Cek Tidur, Tanya AI, Sumber)"] -->|"POST /api/chat (JSON ≤32 KiB)"| W["TanStack Start Server Proxy"]
    W -->|"POST /v1/chat + X-Internal-Token"| R["FastAPI RAG Service"]
    R --> G["Guard Lokal (Darurat, PII, Medis Pribadi, Klarifikasi)"]
    G -->|"Lolos Guard"| Q["Query Rewrite + Alias ID-EN"]
    Q --> F["FAISS IndexFlatIP (Top-4, prioritas main)"]
    F -->|"Skor ≥ 0.58"| L["Google Gemini API (JSON Schema)"]
    L --> V["Validasi chunkIds di Server"]
    V -->|"Valid"| B
    D["healthy_sleep.pdf (SHA-256 terverifikasi)"] --> I["CLI Ingest (extract / build-index)"]
    I --> F
    D --> P["/sources/healthy_sleep.pdf#page=N"]
    B --> P
```

- **Frontend Web (`healthysleep/web/`)**: React 19, TypeScript, TanStack Start/Router, Tailwind CSS v4, Lucide Icons, Sonner, jsPDF, dan Nitro (`node-server` untuk lokal, `vercel` untuk deploy).
- **Backend RAG (`healthysleep/rag/`)**: Python `3.13`, FastAPI, Uvicorn, PyMuPDF (`2.2`), `faiss-cpu` (`1.16.1`), `google-genai` (`3.11.0`), Pydantic v2, dan `pytest`.

---

# Evaluasi & Pengujian

![Web Tests](https://img.shields.io/badge/Web_Tests-23%2F23_Passed-10B981)
![Python Tests](https://img.shields.io/badge/Python_Tests-11%2F11_Passed-10B981)
![Set B](https://img.shields.io/badge/Set_B_Boundaries-12%2F12_Passed-10B981)
![Retrieval hit@4](https://img.shields.io/badge/Retrieval_hit%404-20%2F20_(100%25)-10B981)

| Pengujian / Evaluasi | Hasil Terverifikasi |
| :--- | :--- |
| **Web (`typecheck`, `lint`, `vitest`)** | `tsc --noEmit` 0 error · `eslint` 0 error · `vitest` **23/23 PASS** · Build `.vercel/output` & `.output` lulus |
| **Backend Python (`pytest -v`)** | **11/11 PASS** (`test_ingest.py`, `test_guards_and_rag.py`, `test_api.py`) |
| **Set D Live (kalibrasi, threshold `0.58`)** | **8/8 PASS** (`p50 = 3.981 ms`, `p95 = 12.262 ms`) |
| **Set B Live (`B01–B12`, batas & validasi sitasi)** | **12/12 PASS** (luar cakupan `4/4`, batas medis/darurat/privasi/sitasi `8/8`) |
| **Set Q Live (`Q01–Q20`, `gemini-3.5-flash-lite`)** | **Retrieval `hit@4`: 20/20 (100%)** · Gabungan **16/20** (Putaran 1) & **17/20** (Putaran 2, jeda 3,5 dtk; 2 error sementara `503 UNAVAILABLE` + 1 batas hlm. 34–35 pada `Q09`) |
| **UAT Peserta Dewasa** | `BELUM DIUJI` (menunggu sesi uji coba dengan ≥5 responden dewasa) |

---

# Menjalankan Secara Lokal

### 1. Persiapan PDF & Environment

```powershell
# Verifikasi hash PDF web identik dengan korpus akar
Copy-Item ..\healthy_sleep.pdf .\web\public\sources\healthy_sleep.pdf -Force
(Get-FileHash .\web\public\sources\healthy_sleep.pdf -Algorithm SHA256).Hash
# 11747C5FED332670821A8A60BFD39880AD2F8DF2EA576A2D9F49D8EBE2CC6751
```

### 2. Setup & Build Indeks RAG (`healthysleep/rag/`)

```powershell
cd healthysleep\rag
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Isi GEMINI_API_KEY & RAG_INTERNAL_TOKEN di .env (atau biarkan RAG_MODE=mock untuk mode demo tanpa key)

# Ekstraksi & audit tanpa API key:
.\.venv\Scripts\python.exe scripts/ingest.py --mode extract --pdf ..\..\healthy_sleep.pdf --out-dir .\artifacts\extract_audit

# Build indeks FAISS live (memerlukan GEMINI_API_KEY):
.\.venv\Scripts\python.exe scripts/ingest.py --mode build-index --pdf ..\..\healthy_sleep.pdf --out-dir .\artifacts\current
```

### 3. Setup Web (`healthysleep/web/`)

```powershell
cd healthysleep\web
npm ci
Copy-Item .env.example .env
# Pastikan RAG_API_BASE_URL=http://127.0.0.1:8000 dan RAG_INTERNAL_TOKEN sama dengan rag/.env
```

### 4. Jalankan Kedua Layanan (2 Terminal)

```powershell
# Terminal 1 — FastAPI RAG
cd healthysleep\rag
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Web (Dev)
cd healthysleep\web
npm run dev
```

Buka `http://localhost:8080/` di browser.

### 5. Live Deployment (Vercel)

- **Live Website**: https://healthysleep-assistant.vercel.app/
- Konfigurasi tersedia di `healthysleep/web/vercel.json` dan `vite.config.ts` otomatis memakai preset Nitro `vercel` saat `VERCEL=1` atau `NITRO_PRESET=vercel`.

```powershell
cd healthysleep\web
$env:NITRO_PRESET="vercel"
npm run build
# Output siap di .vercel/output/ untuk vercel deploy --prebuilt atau Git deploy (Root Directory: healthysleep/web)
```

Atur Environment Variables di Vercel: `RAG_API_BASE_URL` (URL HTTPS layanan FastAPI+FAISS yang di-host terpisah) dan `RAG_INTERNAL_TOKEN` (atau `RAG_CLIENT_MODE=mock` untuk mode demo web-only).

---

# Dokumen Pendukung & Laporan

- [Laporan Proyek UAS (Lengkap untuk Dosen)](docs/LAPORAN_PROYEK_UAS.md)
- [Laporan Evaluasi & Skor Live/Mock](docs/EVALUATION_REPORT.md)
- [Audit Korpus & Persiapan Data](docs/CORPUS_AUDIT.md)
- [Ringkasan CRISP-DM & Skrip Demo](docs/CRISP_DM_SUMMARY.md)

---

<div align="center">

_Dokumentasi ini disusun oleh **Kelompok 15** (**M Faraby Thahrurrasyid**, **Hilman Maulana**, **Sayyid Maula Rafsanjani**) sebagai Proyek Akhir (UAS) Mata Kuliah **Sains Data** di bawah bimbingan **Ibu Widya Puteri Aulia, S.Kom., M.T.** — Teknik Informatika, UIN Sunan Gunung Djati Bandung (2026)._

</div>
