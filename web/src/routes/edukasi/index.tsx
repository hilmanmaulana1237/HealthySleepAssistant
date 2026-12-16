import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Search,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/AppShell";
import { FadeUp } from "@/components/Motion";
import { buildPdfPageUrl } from "@/lib/chat-contract";
import { SLEEP_GUIDE_MODULES, SLEEP_MYTHS, type SleepCategory } from "@/lib/sleep-education";

export const Route = createFileRoute("/edukasi/")({
  head: () => ({
    meta: [
      { title: "Edukasi Tidur — HealthySleep Assistant" },
      {
        name: "description",
        content:
          "Kumpulan modul edukasi kesehatan tidur dan pelurusan mitos tidur berdasarkan panduan NIH Your Guide to Healthy Sleep (2011).",
      },
    ],
  }),
  component: EdukasiIndexPage,
});

const KATEGORI_LIST: Array<SleepCategory | "Semua"> = [
  "Semua",
  "Dasar Tidur",
  "Kebiasaan Sehat",
  "Gangguan Tidur",
];

export function EdukasiIndexPage() {
  const [category, setCategory] = useState<SleepCategory | "Semua">("Semua");
  const [search, setSearch] = useState("");

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SLEEP_GUIDE_MODULES.filter(
      (m) => category === "Semua" || m.category === category,
    ).filter(
      (m) =>
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.keyPoints.some((p) => p.toLowerCase().includes(q)),
    );
  }, [category, search]);

  return (
    <div className="pb-8">
      <PageHeader
        title="Edukasi Tidur"
        sub="Ringkasan terstruktur dari panduan resmi NIH (Revisi 2011)"
        badge="6 Modul + Mitos Tidur"
      />

      <div className="space-y-4 p-4">
        <FadeUp index={0} className="space-y-2.5">
          <div data-tour="edukasi-filter" className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                aria-label="Cari materi tidur"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari topik (REM, insomnia, kafein, CPAP…)"
                className="w-full rounded-2xl border bg-card py-2.5 pl-10 pr-4 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {KATEGORI_LIST.map((kat) => (
                <button
                  key={kat}
                  type="button"
                  onClick={() => setCategory(kat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    category === kat
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "surface-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {kat}
                </button>
              ))}
            </div>
          </div>
        </FadeUp>

        <FadeUp index={1} className="space-y-3">
          {filteredModules.length > 0 ? (
            filteredModules.map((mod) => (
              <article key={mod.slug} className="surface-card rounded-3xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold text-primary">
                    <BookOpen className="h-3 w-3" />
                    {mod.category}
                  </span>
                  <a
                    href={buildPdfPageUrl(mod.pdfPages[0]!)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                  >
                    PDF hlm. {mod.pdfPages[0]} ({mod.printedRange})
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <h2 className="mt-2 font-display text-lg font-bold text-foreground">{mod.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{mod.summary}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to="/edukasi/$slug"
                    params={{ slug: mod.slug }}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground transition hover:bg-primary/90"
                  >
                    Baca Modul
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to="/chat"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border bg-card px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-secondary"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-primary" />
                    Tanya AI
                  </Link>
                </div>
              </article>
            ))
          ) : (
            <div className="surface-card rounded-2xl border-dashed p-5 text-center text-xs text-muted-foreground">
              Tidak ada modul yang cocok dengan kata kunci tersebut.
            </div>
          )}
        </FadeUp>

        <FadeUp index={2}>
          <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-secondary text-primary">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  Mitos vs Fakta Tidur
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Dirangkum dari bagian Top 10 Sleep Myths &amp; Tips NIH (2011)
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {SLEEP_MYTHS.map((item, idx) => (
                <div key={idx} className="rounded-2xl border bg-background/70 p-3 text-xs">
                  <p className="font-semibold text-foreground">Mitos: “{item.myth}”</p>
                  <p className="mt-1.5 flex items-start gap-1.5 leading-relaxed text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>
                      <strong className="text-foreground">Fakta:</strong> {item.fact}{" "}
                      <a
                        href={buildPdfPageUrl(item.pdfPage)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-primary hover:underline"
                      >
                        (PDF hlm. {item.pdfPage})
                      </a>
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </FadeUp>
      </div>
    </div>
  );
}
