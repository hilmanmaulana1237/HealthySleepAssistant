import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ExternalLink, FileText, Hash, MessageCircle, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { FadeUp } from "@/components/Motion";
import { SOURCE_INFO, SOURCE_PDF_PATH } from "@/lib/chat-contract";

export const Route = createFileRoute("/sumber")({
  head: () => ({
    meta: [
      { title: "Sumber & Catatan Data — HealthySleep Assistant" },
      {
        name: "description",
        content:
          "Informasi korpus NIH Your Guide to Healthy Sleep (Revisi 2011), tautan PDF resmi, penjelasan penomoran halaman, dan kebijakan data chat sementara.",
      },
    ],
  }),
  component: SumberPage,
});

export function SumberPage() {
  return (
    <div className="pb-8">
      <PageHeader
        title="Sumber & Data"
        sub="Dokumen rujukan utama, penomoran halaman, dan penanganan data chat"
        badge="NIH No. 11-5271"
      />

      <div className="space-y-4 p-4">
        <FadeUp index={0}>
          <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                <BookOpen className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-foreground">
                  {SOURCE_INFO.title}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{SOURCE_INFO.publisher}</p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-2 rounded-2xl border bg-background/60 p-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-muted-foreground">Edisi</dt>
                <dd className="mt-0.5 font-medium text-foreground">{SOURCE_INFO.edition}</dd>
              </div>
              <div>
                <dt className="font-semibold text-muted-foreground">Jumlah Halaman</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {SOURCE_INFO.pageCount} halaman PDF (Bahasa Inggris)
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-muted-foreground">
                  SHA-256 Korpus Terverifikasi
                </dt>
                <dd className="mt-0.5 break-all font-mono text-[11px] text-foreground">
                  {SOURCE_INFO.sha256}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={SOURCE_PDF_PATH}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90"
              >
                <FileText className="h-4 w-4" />
                Buka PDF Lengkap
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={SOURCE_INFO.nhlbiCatalogUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
              >
                Katalog NHLBI
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </section>
        </FadeUp>

        <FadeUp index={1}>
          <section className="surface-card space-y-2.5 rounded-3xl p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-secondary text-primary">
                <Hash className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-foreground">
                Penjelasan Nomor Halaman
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tautan sitasi di <strong>Tanya AI</strong> menggunakan nomor{" "}
              <strong>halaman PDF fisik (1–72)</strong> pada fragmen <code>#page=N</code> agar
              penampil PDF membuka halaman yang tepat. Karena terdapat halaman sampul, kosong, dan
              daftar isi di awal dokumen, nomor halaman cetak di dalam buku lebih kecil 6 angka dari
              nomor PDF pada bagian isi utama (contoh: <strong>PDF hlm. 7 = buku hlm. 1</strong>,{" "}
              <strong>PDF hlm. 34 = buku hlm. 28</strong>,{" "}
              <strong>PDF hlm. 60 = buku hlm. 54</strong>).
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Jika penampil PDF di peramban ponsel mengabaikan fragmen <code>#page=</code>, gunakan
              angka <strong>PDF hlm.</strong> yang ditampilkan pada chip sitasi untuk melompat ke
              halaman tersebut secara manual.
            </p>
          </section>
        </FadeUp>

        <FadeUp index={2}>
          <section className="surface-card space-y-2.5 rounded-3xl p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-secondary text-primary">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-foreground">
                Penggunaan Data Chat &amp; Privasi
              </h2>
            </div>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
              <li>
                Riwayat percakapan hanya disimpan di memori sementara selama halaman{" "}
                <strong>Tanya AI</strong> terbuka. Memuat ulang halaman, berpindah menu, atau
                menekan <strong>Chat baru</strong> akan mengosongkan sesi.
              </li>
              <li>
                Pada mode live, pertanyaan dan riwayat relevan yang lolos pemeriksaan lokal dikirim
                ke layanan RAG dan Gemini API untuk penyusunan jawaban. Jangan memasukkan identitas
                pribadi, alamat surel, nomor telepon, atau rekam medis pribadi.
              </li>
              <li>
                Informasi kesehatan bersumber dari revisi Agustus 2011 untuk edukasi umum dan tidak
                menggantikan penilaian tenaga kesehatan profesional.
              </li>
            </ul>
            <div className="pt-1">
              <Link
                to="/chat"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Kembali ke Tanya AI
              </Link>
            </div>
          </section>
        </FadeUp>
      </div>
    </div>
  );
}
