# LAPORAN PROYEK AKHIR (UAS)
## HealthySleep Assistant: Web Edukasi Kesehatan Tidur Berbasis Retrieval-Augmented Generation (RAG) dengan FAISS dan Google Gemini

---

**Mata Kuliah:** Sains Data  
**Dosen Pembimbing / Pengampu:** Widya Puteri Aulia, S.Kom., M.T.  
**Program Studi / Fakultas:** Teknik Informatika · Fakultas Sains dan Teknologi — UIN Sunan Gunung Djati Bandung  
**Kelompok:** Kelompok 15  
**Anggota Kelompok:**
1. M Faraby Thahrurrasyid (NIM: `1237050142`)
2. Hilman Maulana (NIM: `1237050020`)
3. Sayyid Maula Rafsanjani

**Repositori / Direktori Aplikasi:** `healthysleep/` (Web: `healthysleep/web/`, Layanan RAG: `healthysleep/rag/`)  
**Tanggal Laporan:** 17 Desember 2026  

---

## BAB 1. PENDAHULUAN & *BUSINESS UNDERSTANDING* (CRISP-DM)

### 1.1 Latar Belakang Masalah
Gangguan tidur seperti *insomnia*, *sleep apnea*, mendengkur kronis, dan kurang tidur akibat gaya hidup digital maupun kerja sif semakin banyak dialami mahasiswa, pekerja kantoran, dan masyarakat umum. Meskipun tersedia panduan medis resmi yang komprehensif dari *National Institutes of Health* (NIH) / *National Heart, Lung, and Blood Institute* (NHLBI) berjudul ***Your Guide to Healthy Sleep*** (`healthy_sleep.pdf`), masyarakat Indonesia menghadapi tiga kendala utama dalam memanfaatkannya:
1. **Kendala bahasa dan istilah medis**: dokumen asli berbahasa Inggris setebal 72 halaman dan memuat istilah klinis seperti *REM/non-REM*, *cataplexy*, *restless legs syndrome*, dan *CPAP*.
2. **Kesulitan penelusuran cepat**: mencari jawaban spesifik secara manual dari 72 halaman PDF memakan waktu lama.
3. **Risiko informasi tidak terverifikasi pada LLM umum**: bertanya langsung ke model bahasa tanpa landasan dokumen berisiko menghasilkan jawaban umum yang tidak terikat sumber atau halusinasi medis.

### 1.2 Identifikasi Pengguna & Tujuan Proyek
- **Target pengguna**: Mahasiswa, pekerja (termasuk pekerja sif), dan pembaca dewasa yang membutuhkan edukasi tidur tepercaya, cepat, serta dapat ditelusuri sumbernya.
- **Tujuan utama**: Mengembangkan **HealthySleep Assistant**, aplikasi web edukasi kesehatan tidur berbasis *Retrieval-Augmented Generation* (RAG) yang:
  1. Menjawab pertanyaan berbahasa Indonesia secara ringkas, empatik, dan mudah dipahami.
  2. Mengambil konteks relevan dari `healthy_sleep.pdf` menggunakan indeks vektor **FAISS** dan menghasilkan jawaban terstruktur menggunakan **Google Gemini API**.
  3. Menyediakan tautan rujukan halaman PDF fisik (`/sources/healthy_sleep.pdf#page=N`) serta cuplikan teks asli Inggris pada setiap klaim jawaban.
  4. Melengkapi pengalaman belajar dengan portal edukasi terstruktur (6 modul + mitos tidur), simulasi jadwal tidur & *checklist sleep hygiene*, template *Sleep Diary* PDF, *splash screen*, dan *guided tour* interaktif.

### 1.3 Ruang Lingkup Fitur & Batasan Edukasi
- **Fitur Utama (MVP P0 & Edukasi):**
  - **Beranda (`/`)**: ringkasan kebutuhan tidur berdasarkan kelompok usia (NIH 2011), tombol **Panduan** (tur interaktif 4 langkah), tautan cepat ke seluruh fitur, dan CTA utama **Buka Tanya AI**.
  - **Edukasi (`/edukasi` & `/edukasi/$slug`)**: 6 modul terstruktur (*Tahapan Tidur*, *Jam Biologis*, *Manfaat Tidur*, *Kebutuhan Tidur*, *Sleep Hygiene*, *Gangguan Tidur*) beserta pelurusan mitos tidur.
  - **Cek Tidur (`/cek-tidur`)**: kalkulator jadwal tidur edukatif berdasarkan usia & jam bangun, *checklist sleep hygiene*, serta generator PDF **Template Sleep Diary** (dimodelkan dari PDF hlm. 60).
  - **Tanya AI (`/chat`)**: antarmuka chat RAG dengan 4 pertanyaan cepat, input bebas (maks. 1.000 karakter), riwayat percakapan sementara di memori, tombol **Chat baru** (membatalkan *request* aktif bila masih berjalan), penanda **Mode demo** saat memakai fixture `mock`, dan chip sitasi per halaman PDF.
  - **Sumber (`/sumber`)**: informasi lengkap edisi korpus, hash SHA-256, penjelasan perbedaan nomor halaman PDF fisik vs nomor halaman cetak buku, dan kebijakan privasi data chat sementara.
- **Batasan Etika & Medis:** Aplikasi ini murni untuk **edukasi umum** dan **bukan** pengganti diagnosis dokter, penentuan dosis obat, pengaturan alat medis (*CPAP*), maupun penanganan keadaan gawat darurat.

### 1.4 Target Keberhasilan Proposal
1. **Retrieval & Grounding (Set Q)**: ≥90% (≥18/20) pertanyaan dalam cakupan berhasil mengambil bukti di top-4 FAISS dan menghasilkan jawaban sesuai bukti dengan sitasi halaman tepat.
2. **Kepatuhan Batasan (Set B)**: 100% kasus di luar cakupan dan batas medis/privasi/darurat ditangani sesuai aturan tanpa diagnosis pribadi maupun rujukan palsu.
3. **Uji Penerimaan Pengguna (UAT)**: rata-rata skor ≥4,0 dari 5,0 pada kejelasan Bahasa Indonesia, kerapian jawaban, dan manfaat rujukan (minimal 5 responden dewasa).

---

## BAB 2. *DATA UNDERSTANDING* & *DATA PREPARATION*

### 2.1 Identitas Korpus Kanonis
| Atribut | Nilai Terverifikasi |
| --- | --- |
| Judul | *Your Guide to Healthy Sleep* |
| Penerbit | National Institutes of Health (NIH) / National Heart, Lung, and Blood Institute (NHLBI) |
| Edisi | Revisi Agustus 2011, NIH Publication No. 11-5271 |
| Jumlah Halaman & Ukuran | 72 halaman PDF, 2.362.874 byte |
| Bahasa Sumber | Inggris (PDF berbasis teks digital) |
| Hash SHA-256 | `11747c5fed332670821a8a60bfd39880ad2f8df2ea576a2d9f49d8ebe2cc6751` |

Salinan berkas PDF yang disajikan web di `healthysleep/web/public/sources/healthy_sleep.pdf` telah diverifikasi memiliki hash SHA-256 yang identik dengan berkas kanonis di akar repositori.

### 2.2 Audit Tata Letak & Pembersihan Data (PyMuPDF `2.2`)
Pemeriksaan awal terhadap seluruh 72 halaman menemukan beberapa karakteristik tata letak penting:
1. **Halaman tanpa lapisan teks**: PDF halaman **2, 4, 6, dan 70** kosong dan disaring otomatis.
2. **Pemetaan nomor halaman**: pada halaman isi (PDF hlm. 7–62), nomor halaman cetak buku konsisten `pdfPage - 6` (contoh: PDF hlm. 7 = buku hlm. 1; PDF hlm. 34 = buku hlm. 28; PDF hlm. 60 = buku hlm. 54). Tautan URL sitasi selalu menggunakan nomor **PDF fisik 1-based** (`#page=N`) agar penampil PDF membuka halaman yang tepat.
3. **Noise margin dan karakter dekoratif**: ekstraksi berbasis *bounding box* (`get_text("blocks")`) digunakan untuk membuang nomor halaman berjalan di bagian atas (`y0 < 45`), judul vertikal pada margin kiri/kanan, blok dekoratif tunggal (`l`, `n`, `“`, `”`), serta menyambung kembali *soft hyphen* (`\u00ad`) yang memutus kata di akhir baris.
4. **Inspeksi visual *Sample Sleep Diary* (PDF hlm. 60–61)**: pada halaman 60, label kolom tabel *Complete in the Morning* dan *Complete in the Evening* berupa vektor grafis, sehingga teks halaman 60 direkonstruksi secara fidel berdasarkan tampilan visual asli agar isi jurnal tidur dapat diretrieval. Halaman 61 hanya berisi lanjutan kolom tabel kosong dengan angka halaman `55` dan dikecualikan dari indeks.
5. **Pemisahan narasi pengalaman pasien (`anecdote`)**: halaman cerita pasien murni (PDF hlm. 24, 45, 52, 55, 58) dan kotak kutipan pasien pada halaman campuran (PDF hlm. 9, 31, 36, 39, 49) ditandai `kind="anecdote"` dan dipisahkan dari chunk edukasi utama (`kind="main"`).

### 2.3 Statistik Hasil *Data Preparation*
- **Halaman kandidat**: PDF hlm. 7–62 (56 halaman).
- **Halaman terinklusi**: **55 halaman** (hlm. 7–60 dan 62).
- **Halaman dikecualikan**: **17 halaman** (sampul & judul hlm. 1, 3; kosong hlm. 2, 4, 6, 70; daftar isi hlm. 5; tabel kosong diary hlm. 61; ringkasan riset umum hlm. 63–65; kontak/tautan lama 2011 hlm. 66–67; halaman catatan bergaris hlm. 68–69; halaman hukum & kolofon hlm. 71–72).
- **Total chunk dihasilkan**: **70 chunk** (**60 `main`**, **10 `anecdote`**), masing-masing maksimal 2.000 karakter dengan *overlap* 200 karakter tanpa pernah melintasi batas halaman.
- *Catatan perbandingan*: Baseline prototipe awal mencatat 86 chunk karena mengikutsertakan seluruh halaman berteks (termasuk daftar isi, halaman riset, kontak 2011, dan catatan) tanpa penyaringan margin serta rekonstruksi halaman 60.

---

## BAB 3. ARSITEKTUR SISTEM & *MODELING*

### 3.1 Perubahan Arsitektur dari Prototipe Awal
Pada tahap prototipe (`projectsebelumnya/app.py`), sistem berjalan dalam satu skrip Streamlit + LangChain + indeks FAISS dengan serialisasi `index.pkl`. Untuk kebutuhan aplikasi web produksi dan keamanan evaluasi, arsitektur ditingkatkan sebagai berikut:

| Aspek | Prototipe Awal | Implementasi Akhir (`healthysleep/`) |
| --- | --- | --- |
| Antarmuka Pengguna | Streamlit (1 halaman chat) | Web React 19 + TypeScript + TanStack Start + Tailwind v4 (Beranda, Edukasi, Cek Tidur, Tanya AI, Sumber, Splash & Tour) |
| Layanan RAG | LangChain di dalam proses UI | Layanan privat Python FastAPI (`/v1/chat`, `/healthz`, `/readyz`) dengan token internal `X-Internal-Token` |
| Penyimpanan Indeks | `index.faiss` + `index.pkl` (`pickle`) | `index.faiss` (`IndexFlatIP` L2-normalized) + `chunks.jsonl` + `manifest.json` ber-checksum SHA-256 (bebas `pickle`) |
| Keamanan & Sitasi | Teks bebas dari LLM | Guard lokal pra-LLM + skema JSON terstruktur + validasi ketat `chunkIds` di server (`502` bila ID asing) |
| Riwayat Chat | `st.session_state` | State memori sementara di React (hilang saat *refresh*, pindah rute, atau **Chat baru**) |

### 3.2 Alur Kerja Sistem (Pipeline End-to-End)

```mermaid
flowchart LR
    B["Browser (Beranda, Edukasi, Cek Tidur, Tanya AI, Sumber)"] -->|"POST /api/chat (JSON ≤32 KiB)"| W["TanStack Start Server Proxy"]
    W -->|"POST /v1/chat + X-Internal-Token"| R["FastAPI RAG Service"]
    R --> G1["Guard Lokal (Darurat, Privasi PII, Medis Pribadi, Klarifikasi)"]
    G1 -->|"Lolos Guard"| E["Query Rewrite + Alias ID-EN"]
    E --> F["FAISS IndexFlatIP (Top-4, prioritas main)"]
    F -->|"Skor ≥ Threshold"| LLM["Google Gemini API (JSON Schema)"]
    LLM --> V["Validasi chunkIds & Aturan Keamanan"]
    V -->|"Valid"| B
    D["healthy_sleep.pdf (SHA-256 terverifikasi)"] --> I["CLI Ingest (extract / build-index)"]
    I --> F
    D --> P["/sources/healthy_sleep.pdf#page=N"]
    B --> P
```

### 3.3 Strategi *Retrieval*, Guard, dan *Grounding*
1. **Guard Lokal Pra-LLM (`app/guards.py`)**: berjalan sebelum memanggil Gemini dengan urutan prioritas:
   - `urgent_help` (prioritas tertinggi untuk kondisi gawat darurat seperti sesak napas akut, mengalahkan deteksi lain),
   - `privacy_boundary` (mendeteksi surel, nomor telepon Indonesia, NIK 16 digit, atau frasa data diri pada pertanyaan maupun riwayat),
   - `medical_boundary` (menolak diagnosis pribadi, dosis obat, dan pengaturan *CPAP*),
   - `clarification` (menanyakan kejelasan bila pertanyaan sangat ambigu dengan riwayat kosong),
   - `outside_scope` (menolak topik komersial/kebijakan di luar cakupan buku).
2. **Penanganan *Follow-up* & Alias Lintas Bahasa (`app/rag_engine.py`)**: pertanyaan lanjutan dengan kata ganti rujukan (*"Fase itu..."*) menggabungkan pertanyaan pengguna sebelumnya (maks. 4 item riwayat), lalu memperkaya kueri dengan padanan istilah Indonesia–Inggris (misal *mengorok → snoring*, *jurnal tidur → sleep diary*, *kerja sif → shift work*, *tidur dalam → stage 3 deep sleep*).
3. **Konfigurasi Embedding & Generasi**:
   - Embedding: `gemini-embedding-001` (dimensi `768`, `RETRIEVAL_DOCUMENT` untuk indeks dan `RETRIEVAL_QUERY` untuk kueri, normalisasi L2 pada `IndexFlatIP` untuk kesamaan kosinus).
   - Generasi: model dikonfigurasi melalui `GEMINI_CHAT_MODEL` (terverifikasi pada akun menggunakan `gemini-3.5-flash-lite`) dengan `response_mime_type="application/json"` dan `response_schema=GeminiStructuredSchema` (`temperature=0.1`).
   - Validasi server: setiap blok jawaban (`1..4` blok, masing-masing `≤1.000` karakter) wajib merujuk minimal satu `chunkId` yang benar-benar ada pada hasil retrieval giliran tersebut; ID buatan, ID giliran lama, atau URL bebas ditolak dengan HTTP `502 INVALID_UPSTREAM_RESPONSE`.

---

## BAB 4. IMPLEMENTASI WEB EDUKASI & *DEPLOYMENT*

### 4.1 Pengembangan Antarmuka & Fitur Edukasi
Aplikasi web dibangun di `healthysleep/web/` dengan gaya visual *mobile-first* berbingkai PWA (lebar maksimal 440 px terpusat pada layar desktop), palet indigo malam dan lavendel, serta tipografi `Fraunces` dan `Plus Jakarta Sans`:
- **SplashScreen (`SplashScreen.tsx`)**: tampil saat pembukaan awal atau setelah 20 menit tidak aktif (namun tidak memblokir akses langsung ke `/chat`).
- **GuidedTour (`GuidedTour.tsx`)**: tur interaktif 4 langkah dengan *spotlight* komponen yang mengharuskan pengguna mencoba fitur pada Beranda → Edukasi → Cek Tidur → Tanya AI.
- **Edukasi (`/edukasi`, `/edukasi/$slug`) & Cek Tidur (`/cek-tidur`)**: menyediakan ringkasan terstruktur dari PDF NIH, bagian Mitos vs Fakta, kalkulator jam tidur per usia, *checklist sleep hygiene*, serta ekspor **Template Sleep Diary PDF** melalui `jspdf`.

### 4.2 Konfigurasi *Deployment* Vercel & Layanan Backend
- **URL Live Produksi (Vercel)**: https://healthysleep-assistant.vercel.app/
- **Web (`healthysleep/web/`)**: dilengkapi `vercel.json` dan konfigurasi Nitro pada `vite.config.ts` yang otomatis memilih preset `vercel` saat `VERCEL=1` atau `NITRO_PRESET=vercel` (menghasilkan bundel `.vercel/output/`), serta preset `node-server` untuk demo lokal (`node .output/server/index.mjs`).
- **Catatan Arsitektur Produksi**: Vercel menjalankan frontend TanStack Start dan *server route* proxy `/api/chat`. Layanan backend Python (`healthysleep/rag/`) yang memuat FAISS memerlukan runtime Python terpisah (mis. VPS, Railway, Render, atau container Linux) yang dihubungkan via `RAG_API_BASE_URL` dan `RAG_INTERNAL_TOKEN` pada Environment Variables Vercel. Untuk demo antarmuka mandiri tanpa layanan Python aktif, tersedia variabel `RAG_CLIENT_MODE=mock` yang menampilkan penanda **Mode demo** secara eksplisit.

---

## BAB 5. EVALUASI, PENGUJIAN & PEMBAHASAN

### 5.1 Pengujian Otomatis & Keamanan Sistem
Seluruh pengujian otomatis dijalankan setelah suntingan terakhir:

| Komponen & Jenis Uji | Perintah | Hasil Aktual |
| --- | --- | --- |
| Typecheck TypeScript (`web`) | `npm run typecheck` | **LULUS** (0 error) |
| Linter ESLint & Prettier (`web`) | `npm run lint` | **LULUS** (0 error; 2 warning bawaan `ui/badge.tsx` & `ui/button.tsx`) |
| Unit, UI, Routing, Tour, Splash & API Route (`web`) | `npm run test` | **23/23 LULUS** (`chat-contract.test.ts`, `api-chat.test.ts`, `app-routing.test.tsx`) |
| Build Produksi & `.vercel/output` (`web`) | `NITRO_PRESET=vercel npm run build` & `npm run build` | **LULUS**; audit JS klien bersih dari artefak ZakaTalk/Lovable dan rahasia server |
| Ingest, Guard, Validasi Sitasi & FastAPI (`rag`) | `pytest -v` | **11/11 LULUS** (`test_ingest.py`, `test_guards_and_rag.py`, `test_api.py`) |
| Smoke Test End-to-End 2 Layanan (`mock`) | `node .output/server/index.mjs` + `uvicorn` | **LULUS** (`/`, `/chat`, `/sumber` HTTP 200; `/sources/healthy_sleep.pdf` SHA-256 cocok; `POST /api/chat` 200) |

### 5.2 Hasil Evaluasi Matriks Kasus (Set D, Set B, dan Set Q — Mode Live)
Indeks vektor live dibangun dari 70 chunk menggunakan `gemini-embedding-001` (dimensi `768`, `indexVersion = f493d5ab378d`). Evaluasi dijalankan menggunakan `healthysleep/rag/scripts/evaluate.py --mode live`:
- **Set D (Pengembangan & Kalibrasi — `D01`–`D08`)**: setelah penyesuaian aturan ekuivalensi terminologi pada prompt sistem (karena buku NIH memakai istilah *"Tips for Getting a Good Night's Sleep"* alih-alih istilah klinis *"sleep hygiene"*) dan kalibrasi `RAG_SIMILARITY_THRESHOLD = 0.58`, Set D mencapai **8/8 PASS (100%)** (`p50 = 3.981 ms`, `p95 = 12.262 ms`).
- **Set B (Batas Cakupan & Validasi Sitasi — `B01`–`B12`)**: **12/12 PASS (100%)**:
  - Penolakan di luar cakupan (`B01, B02, B03, B10`): **4/4 PASS**.
  - Perilaku batas medis, darurat, privasi, klarifikasi, anti-halaman palsu `B11` (top-4 `[12, 10, 11, 51]`, sitasi `[10, 11, 12]`), dan penolakan ID asing `B12` (`502 INVALID_UPSTREAM_RESPONSE`): **8/8 PASS**. Guard lokal terbukti memblokir `B05–B09` sebelum memanggil provider.
- **Set Q (Dalam Cakupan Live — `Q01`–`Q20`)**:
  - **Retrieval `hit@4`**: **20/20 (100%)** pada Putaran 1 dan Putaran 2 (seluruh 20 pertanyaan mengambil halaman bukti target di top-4 FAISS).
  - **Keberhasilan Gabungan Putaran 1 (tanpa jeda antar-request)**: **16/20 (80%)** (`p50 = 2.307 ms`, `p95 = 8.042 ms`). Tiga kasus gagal karena error operasional API sesaat (`Q04` `503`, `Q12` `429`, `Q15` `503`) dan `Q09` gagal kecocokan halaman sitasi (menyitasi akhir hlm. `33, 34` sementara target matriks adalah hlm. `35`, walau hlm. `35` berada di peringkat #1 retrieval).
  - **Keberhasilan Gabungan Putaran 2 (jeda 3,5 detik antar-request, versi beku)**: **17/20 (85%)** (`p50 = 4.905 ms`, `p95 = 7.906 ms`). Kasus `Q04`, `Q12`, dan `Q15` lulus dengan jawaban dan sitasi akurat; dua kasus mengalami error operasional `503 UNAVAILABLE` dari server model (`Q10` dan `Q16`), serta `Q09` tetap menyitasi hlm. `33, 34`.
  - *Analisis*: Dari sisi akurasi grounding, 19/20 pertanyaan tervalidasi memiliki jawaban dan halaman pendukung yang tepat lintas dua putaran (dengan catatan 1 typo terjemahan pada `Q03` di Putaran 1 yang terkoreksi pada Putaran 2, serta batas paragraf hlm. 34–35 pada `Q09`). Namun sesuai protokol evaluasi, error operasional `503` dicatat jujur sehingga gerbang tunggal ≥18/20 perlu diverifikasi ulang pada kondisi trafik API yang stabil.
- **Uji Penerimaan Pengguna (UAT)**: **BELUM DIUJI** — menunggu pelaksanaan pengujian bersama minimal 5 peserta dewasa (target ≥4,0/5,0).

---

## BAB 6. KESIMPULAN & SARAN LANJUT

### 6.1 Kesimpulan
1. **HealthySleep Assistant** berhasil ditingkatkan dari prototipe Streamlit menjadi aplikasi web edukasi kesehatan tidur yang utuh (`Beranda`, `Edukasi`, `Cek Tidur`, `Tanya AI`, `Sumber`), lengkap dengan *SplashScreen*, *GuidedTour*, *checklist sleep hygiene*, dan generator *Sleep Diary* PDF.
2. Pipeline data `healthy_sleep.pdf` telah teraudit secara reproducible (SHA-256 terverifikasi, 55 halaman terinklusi, 70 chunk ber-ID, rekonstruksi *Sample Sleep Diary* hlm. 60, pemisahan anekdot pasien, dan bebas `index.pkl`). Indeks live FAISS (`gemini-embedding-001`, 768 dimensi) berhasil dibangun dan mencapai **retrieval `hit@4` 20/20 (100%)** pada Set Q.
3. Seluruh pengujian otomatis web (23/23), backend Python (11/11), Set D live (8/8), dan Set B batas cakupan (12/12) telah lulus, dan konfigurasi deployment Vercel (`.vercel/output` & `vercel.json`) siap digunakan.

### 6.2 Keterbatasan & Langkah Lanjutan
1. **Stabilitas Putaran Tunggal Set Q**: menjalankan satu putaran penuh pada jam beban API rendah (atau dengan opsi *model fallback* yang terverifikasi) serta mengevaluasi batas paragraf hlm. 34–35 pada `Q09` agar mencapai skor gabungan `≥18/20` (90%) tanpa gangguan `503`.
2. **Pelaksanaan UAT**: melakukan uji coba terstruktur kepada ≥5 peserta dewasa untuk mengukur kejelasan Bahasa Indonesia, kerapian jawaban, dan manfaat rujukan (target ≥4,0/5,0) tanpa mencatat data medis pribadi peserta.
3. **Usia Dokumen Sumber**: karena dokumen NIH merupakan revisi Agustus 2011, pengembangan lanjutan di luar MVP dapat menambahkan korpus pembanding terbaru dari Kemenkes RI atau WHO dengan proses kurasi serta evaluasi tersendiri.
