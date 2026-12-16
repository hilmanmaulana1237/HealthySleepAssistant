# Audit Korpus HealthySleep Assistant

## 1. Identitas Sumber Kanonis

| Atribut | Nilai Terverifikasi |
| --- | --- |
| `sourceId` | `nih-healthy-sleep-2011` |
| Judul | *Your Guide to Healthy Sleep* |
| Penerbit | National Institutes of Health (NIH) / National Heart, Lung, and Blood Institute (NHLBI) |
| Edisi | Revisi Agustus 2011, NIH Publication No. 11-5271 |
| Jumlah Halaman PDF | 72 halaman |
| Ukuran Berkas | 2.362.874 byte |
| SHA-256 | `11747c5fed332670821a8a60bfd39880ad2f8df2ea576a2d9f49d8ebe2cc6751` |
| Salinan Web (`/sources/healthy_sleep.pdf`) | SHA-256 identik (`11747c5fed332670821a8a60bfd39880ad2f8df2ea576a2d9f49d8ebe2cc6751`) |
| Alat Ekstraksi | PyMuPDF `2.2` |

## 2. Pemetaan Halaman & Halaman Kosong

- **Halaman tanpa lapisan teks (`empty_text_pages`)**: PDF halaman **2, 4, 6, dan 70** (diverifikasi kosong).
- **Pemetaan halaman cetak vs PDF fisik**: pada bagian isi utama (PDF hlm. 7–62), nomor halaman cetak buku konsisten berada pada `pdfPage - 6`:
  - PDF hlm. 7 = buku hlm. 1 (*Introduction*)
  - PDF hlm. 34 = buku hlm. 28 (*Tips for Getting a Good Night's Sleep*)
  - PDF hlm. 60 = buku hlm. 54 (*Sample Sleep Diary*)
  - PDF hlm. 62 = buku hlm. 56 (*How To Find a Sleep Center and Sleep Specialist*)

## 3. Halaman yang Diikutkan dan Dikecualikan

- **Kandidat korpus utama**: PDF hlm. 7–62 (56 halaman kandidat).
- **Diikutkan (`included_pages`)**: **55 halaman** (PDF hlm. 7–60 dan 62).
- **Dikecualikan (`excluded_pages`, 17 halaman)**:
  - PDF hlm. 1 & 3: sampul depan & halaman judul (`front_matter_cover_or_title`).
  - PDF hlm. 2, 4, 6, 70: halaman kosong tanpa teks (`empty_page_no_text_layer`).
  - PDF hlm. 5: daftar isi (`table_of_contents`).
  - PDF hlm. 61: lanjutan tabel kosong *Sample Sleep Diary* untuk hari Selasa–Minggu; terkonfirmasi lewat inspeksi visual hanya memuat nomor halaman `55` dan teks margin samping (`empty_table_continuation_sleep_diary`).
  - PDF hlm. 63–65: ringkasan umum riset tidur di luar korpus edukasi inti (`research_overview_outside_mvp_corpus`).
  - PDF hlm. 66–67: daftar kontak/tautan lembaga tahun 2011 (`legacy_2011_contact_links`).
  - PDF hlm. 68–69: halaman bergaris kosong untuk catatan (`blank_notes_lines`).
  - PDF hlm. 71–72: keterangan hukum & kolofon belakang (`back_matter_legal_and_colophon`).

## 4. Normalisasi, Audit Tata Letak, dan Penandaan Anekdot

1. **Pembersihan blok margin & dekorasi**: nomor halaman berjalan pada bagian atas (`y0 < 45`), judul berjalan vertikal pada margin kiri/kanan, serta blok karakter dekoratif tunggal (`l`, `n`, `“`, `”`) disaring agar tidak menyela teks utama seperti pada ekstraksi naive `sort=True`.
2. **Pemulihan pemenggalan kata**: soft hyphen (`\u00ad`) pada akhir baris disambung kembali (mis. `biologi\xadcal` → `biological`) sambil mempertahankan tanda hubung nyata (`non-REM`, `6–8`, `sleep-inducing`).
3. **Inspeksi visual PDF hlm. 60–61 (*Sample Sleep Diary*)**: pada PDF asli, label kolom tabel *Complete in the Morning* dan *Complete in the Evening* disimpan sebagai garis vektor sehingga ekstraksi mentah hanya menghasilkan paragraf aksesibilitas yang terpotong-potong. Untuk halaman 60, teks disusun ulang secara fidel mengikuti tampilan visual aktual halaman 60 PDF sehingga isi pagi/malam jurnal tidur dapat ditemukan dengan akurat.
4. **Pemisahan pengalaman pasien (`anecdote`)**:
   - Halaman anekdot murni: PDF hlm. **24, 45, 52, 55, dan 58**.
   - Halaman campuran dengan kotak kutipan pasien: PDF hlm. **9, 31, 36, 39, dan 49**.
   - Total dihasilkan **70 chunk** (`main_chunks = 60`, `anecdote_chunks = 10`). Pencarian FAISS memprioritaskan chunk `main` agar kisah pribadi pasien tidak dijadikan bukti medis umum.
   - Perbedaan terhadap baseline historis proposal (86 chunk): terjadi karena pengecualian halaman non-korpus (1–6, 61, 63–72), pembersihan teks margin/dekorasi berulang, serta pengelompokan blok per halaman maksimal 2.000 karakter tanpa melintasi batas halaman.

## 5. Sampel Chunk Lintas Bagian

| `chunkId` | PDF | Cetak | Bagian | Jenis | Panjang |
| --- | --- | --- | --- | --- | --- |
| `nih-healthy-sleep-2011:p007:c01` | 7 | 1 | Introduction | `main` | 1.075 |
| `nih-healthy-sleep-2011:p021:c01` | 21 | 15 | What Does Sleep Do for You? | `main` | 1.615 |
| `nih-healthy-sleep-2011:p036:c02` | 36 | 30 | Is Snoring a Problem? | `anecdote` | 173 |
| `nih-healthy-sleep-2011:p048:c01` | 48 | 42 | Common Sleep Disorders — Sleep Apnea | `main` | 1.618 |
| `nih-healthy-sleep-2011:p062:c01` | 62 | 56 | How To Find a Sleep Center and Sleep Specialist | `main` | 546 |
