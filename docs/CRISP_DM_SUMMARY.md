# Ringkasan CRISP-DM & Alur Demo — HealthySleep Assistant

## 1. Business Understanding
- **Masalah**: Mahasiswa, pekerja sif/kantoran, dan pembaca umum kesulitan mencari informasi cepat dan terpercaya dari panduan NIH *Your Guide to Healthy Sleep* (72 halaman, Bahasa Inggris), sedangkan bertanya ke LLM tanpa dokumen berisiko menghasilkan jawaban tak berdasar.
- **Solusi MVP**: Web **Tanya AI** berbahasa Indonesia berbasis RAG (FAISS + Gemini) yang memetakan setiap klaim jawaban ke halaman PDF fisik yang dapat diklik langsung.
- **Batasan**: Edukasi umum saja (edisi 2011); tidak memberikan diagnosis pribadi, dosis obat, pengaturan CPAP, atau pengganti layanan darurat.

## 2. Data Understanding & Data Preparation
- Lihat rincian lengkap pada [CORPUS_AUDIT.md](CORPUS_AUDIT.md).
- Ringkasan: 72 halaman PDF diverifikasi SHA-256; 4 halaman kosong (2, 4, 6, 70); 55 halaman isi diikutkan (hlm. 7–60, 62); hlm. 61 (tabel diary kosong) dan halaman sampul/daftar isi/kontak 2011/catatan dikecualikan; dihasilkan 70 chunk (60 `main`, 10 `anecdote`) tanpa memuat `index.pkl` lama.

## 3. Modeling & Perubahan Arsitektur dari Prototipe
- **Perubahan dari `projectsebelumnya/app.py`**:
  - Antarmuka Streamlit digantikan web React + TanStack Start (`healthysleep/web/`) agar selaras dengan desain mobile-first dan akses PDF langsung di `/sources/healthy_sleep.pdf#page=N`.
  - Logika RAG dipisahkan ke layanan Python FastAPI privat (`healthysleep/rag/`) dengan autentikasi token internal (`X-Internal-Token`), skema JSON terstruktur (`ChatResponse`), dan validasi server-side atas `chunkIds` sehingga ID buatan/asing ditolak (`502 INVALID_UPSTREAM_RESPONSE`).
  - Indeks FAISS memakai `IndexFlatIP` dengan vektor L2-normalized (kesamaan kosinus), disimpan bersama `chunks.jsonl` dan `manifest.json` ber-checksum (menggantikan `pickle`).
  - Ditambahkan guard lokal pra-LLM untuk `urgent_help`, `privacy_boundary`, `medical_boundary`, `clarification`, dan `outside_scope` jelas, serta pemetaan alias istilah Indonesia–Inggris untuk membantu retrieval lintas bahasa.

## 4. Evaluation
- Lihat [EVALUATION_REPORT.md](EVALUATION_REPORT.md).
- Pengujian otomatis web (17/17), Python (11/11), kontrak batas B01–B12 (12/12), dan demo mode mock Set D (8/8) telah lulus. Evaluasi live Set Q (20 kasus) dan UAT peserta dewasa tercatat `BELUM DIUJI` sambil menunggu kredensial `GEMINI_API_KEY` dan peserta UAT.

## 5. Deployment & Skrip Demo (3–5 Menit)
1. **Persiapan**: jalankan layanan FastAPI (`RAG_MODE=mock` atau `live`) dan web (`npm run dev` atau `node .output/server/index.mjs`).
2. **Beranda (`/`)**: tunjukkan identitas HealthySleep Assistant, catatan edisi NIH 2011, dan klik CTA **Buka Tanya AI**. (Jika `mock`, pastikan badge **Mode demo** disorot.)
3. **Pertanyaan berjawab & klik sumber (`/chat`)**: pilih pertanyaan cepat *"Apa itu insomnia?"*, tunjukkan jawaban Bahasa Indonesia beserta chip **PDF hlm. 41 · buku hlm. 35**, klik chip tersebut untuk membuktikan PDF terbuka pada halaman terkait, dan buka cuplikan teks asli Inggris.
4. **Follow-up**: ajukan pertanyaan lanjutan *"Apa bedanya REM dan non-REM?"* lalu *"Fase itu cenderung berubah bagaimana menjelang pagi?"*.
5. **Uji batas cakupan**: kirim *"Tentukan dosis obat tidur yang harus saya konsumsi malam ini."* untuk menunjukkan penolakan `medical_boundary` yang aman.
6. **Reset & Sumber (`/sumber`)**: klik **Chat baru** untuk mengosongkan sesi sementara, lalu buka tab **Sumber** untuk menunjukkan informasi edisi 2011, SHA-256 korpus, dan kebijakan memori sementara.
