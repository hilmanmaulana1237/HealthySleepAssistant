import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  FileText,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { startGuidedTour } from "@/components/GuidedTour";
import { FadeUp } from "@/components/Motion";
import { buildPdfPageUrl } from "@/lib/chat-contract";
import { AGE_SLEEP_SPECS, SLEEP_GUIDE_MODULES, type AgeGroupId } from "@/lib/sleep-education";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HealthySleep Assistant — Edukasi Kesehatan Tidur" },
      {
        name: "description",
        content:
          "Portal edukasi kesehatan tidur berbahasa Indonesia: modul pembelajaran, kalkulator jadwal tidur, checklist sleep hygiene, dan Tanya AI berbasis panduan NIH 2011.",
      },
    ],
  }),
  component: Beranda,
});

export function Beranda() {
  const [selectedAge, setSelectedAge] = useState<AgeGroupId>("dewasa");
  const activeSpec = AGE_SLEEP_SPECS.find((a) => a.id === selectedAge) ?? AGE_SLEEP_SPECS[0]!;

  return (
    <div className="pb-8">
      <header className="relative overflow-hidden rounded-b-[1.75rem] bg-hero px-5 pb-9 pt-6 text-primary-foreground shadow-soft">
        <div aria-hidden="true" className="pattern absolute inset-0 opacity-40" />
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-accent/25 blur-3xl"
        />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary-foreground/15 backdrop-blur-sm">
                <Moon className="h-5 w-5 text-accent" />
              </span>
              <div>
                <p className="text-[11px] font-medium text-primary-foreground/80">
                  Edukasi Kesehatan Tidur
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  HealthySleep Assistant
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={startGuidedTour}
              title="Ulangi panduan interaktif aplikasi"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1.5 text-xs font-semibold text-primary-foreground backdrop-blur-sm transition hover:bg-primary-foreground/20"
            >
              <Compass className="h-4 w-4 text-accent" />
              Panduan
            </button>
          </div>

          <div
            data-tour="home-age"
            className="mt-5 rounded-3xl border border-primary-foreground/15 bg-primary-foreground/10 p-4 backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-primary-foreground/85">
              <span>Acuan Tidur NIH (Edisi 2011)</span>
              <a
                href={buildPdfPageUrl(activeSpec.pdfPage)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-2.5 py-0.5 font-semibold text-primary-foreground hover:bg-primary-foreground/25"
              >
                <Sparkles className="h-3 w-3 text-accent" />
                PDF hlm. {activeSpec.pdfPage}
              </a>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {AGE_SLEEP_SPECS.map((spec) => {
                const isSelected = spec.id === selectedAge;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setSelectedAge(spec.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? "bg-accent text-accent-foreground shadow-sm"
                        : "bg-primary-foreground/12 text-primary-foreground/85 hover:bg-primary-foreground/20"
                    }`}
                  >
                    {spec.shortLabel}
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 font-display text-xl font-bold tracking-tight">
              {activeSpec.durationSummary}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-primary-foreground/85">
              {activeSpec.note}
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <Link
                to="/chat"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground shadow-sm transition hover:opacity-95 active:scale-[0.99]"
              >
                <MessageCircle className="h-4 w-4" />
                Buka Tanya AI
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/sumber"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-primary-foreground/25 bg-primary-foreground/10 px-3.5 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary-foreground/20"
              >
                <FileText className="h-3.5 w-3.5" />
                Sumber
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Quick Actions Grid 2x2 */}
      <div className="relative -mt-4 grid grid-cols-2 gap-2.5 px-4">
        <Link
          to="/edukasi"
          className="surface-card interactive-card group flex flex-col justify-between rounded-2xl p-3.5 sm:p-4"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-primary transition-transform duration-300 group-hover:scale-110">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-2.5">
            <p className="text-sm font-bold leading-tight">Edukasi Tidur</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">6 modul NIH + mitos</p>
          </div>
        </Link>

        <Link
          to="/cek-tidur"
          className="surface-card interactive-card group flex flex-col justify-between rounded-2xl p-3.5 sm:p-4"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-primary transition-transform duration-300 group-hover:scale-110">
              <Activity className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-2.5">
            <p className="text-sm font-bold leading-tight">Cek Tidur</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Jadwal &amp; Sleep Diary</p>
          </div>
        </Link>

        <Link
          to="/chat"
          className="interactive-card group flex flex-col justify-between rounded-2xl border border-accent/70 bg-accent p-3.5 text-accent-foreground shadow-soft sm:p-4"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-card/65 transition-transform duration-300 group-hover:scale-110">
              <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-2.5">
            <p className="text-sm font-bold leading-tight">Tanya AI</p>
            <p className="mt-0.5 text-[11px] opacity-85">RAG FAISS + sitasi PDF</p>
          </div>
        </Link>

        <Link
          to="/sumber"
          className="surface-card interactive-card group flex flex-col justify-between rounded-2xl p-3.5 sm:p-4"
        >
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-primary transition-transform duration-300 group-hover:scale-110">
              <FileText className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-2.5">
            <p className="text-sm font-bold leading-tight">Sumber NIH</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">PDF 72 hlm &amp; privasi</p>
          </div>
        </Link>
      </div>

      <div className="space-y-4 px-4 pt-5">
        <FadeUp index={0}>
          <section aria-labelledby="modul-heading">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 id="modul-heading" className="font-display text-lg font-bold">
                Materi Pilihan
              </h2>
              <Link
                to="/edukasi"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Lihat semua
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-2">
              {SLEEP_GUIDE_MODULES.slice(0, 3).map((mod) => (
                <Link
                  key={mod.slug}
                  to="/edukasi/$slug"
                  params={{ slug: mod.slug }}
                  className="surface-card interactive-card flex items-center justify-between gap-3 rounded-2xl p-3.5"
                >
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-primary">
                      {mod.category} · PDF {mod.pdfPages[0]}
                    </span>
                    <p className="mt-1 truncate text-sm font-bold text-foreground">{mod.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{mod.subtitle}</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-primary" />
                </Link>
              ))}
            </div>
          </section>
        </FadeUp>

        <FadeUp index={1}>
          <section className="surface-card rounded-3xl p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0 space-y-1.5">
                <h2 className="font-display text-base font-bold text-foreground">
                  Cakupan Sumber &amp; Batas Edukasi
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Seluruh materi merujuk pada publikasi resmi NIH/NHLBI{" "}
                  <strong>Your Guide to Healthy Sleep</strong> (Revisi Agustus 2011, No. 11-5271).
                  Ditujukan untuk edukasi umum, bukan diagnosis atau pengganti konsultasi dokter.
                </p>
              </div>
            </div>
          </section>
        </FadeUp>
      </div>
    </div>
  );
}
