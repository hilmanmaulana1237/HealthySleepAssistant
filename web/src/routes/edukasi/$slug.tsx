import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { FadeUp } from "@/components/Motion";
import { buildPdfPageUrl } from "@/lib/chat-contract";
import { getSleepModule, SLEEP_GUIDE_MODULES } from "@/lib/sleep-education";

export const Route = createFileRoute("/edukasi/$slug")({
  head: ({ params }) => {
    const mod = getSleepModule(params.slug);
    return {
      meta: [
        { title: `${mod.title} — HealthySleep Assistant` },
        { name: "description", content: mod.summary.slice(0, 155) },
      ],
    };
  },
  component: EdukasiDetailPage,
});

export function EdukasiDetailPage({ overrideSlug }: { overrideSlug?: string } = {}) {
  const params = Route.useParams();
  const mod = getSleepModule(overrideSlug ?? params.slug);

  return (
    <div className="pb-8">
      <PageHeader
        title={mod.shortLabel}
        sub={mod.subtitle}
        badge={`NIH 2011 · ${mod.printedRange}`}
      />

      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/edukasi"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm transition hover:bg-secondary"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-primary" />
            Semua Modul
          </Link>
          <a
            href={buildPdfPageUrl(mod.pdfPages[0]!)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/15"
          >
            PDF hlm. {mod.pdfPages[0]}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {SLEEP_GUIDE_MODULES.map((item) => {
            const active = item.slug === mod.slug;
            return (
              <Link
                key={item.slug}
                to="/edukasi/$slug"
                params={{ slug: item.slug }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "surface-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.shortLabel}
              </Link>
            );
          })}
        </div>

        <FadeUp index={0}>
          <section className="surface-card rounded-3xl p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <BookOpen className="h-4 w-4 text-primary" />
              Ringkasan Materi
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-foreground/90">{mod.summary}</p>
          </section>
        </FadeUp>

        <FadeUp index={1}>
          <section className="rounded-3xl border border-primary/20 bg-secondary/55 p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
              <Sparkles className="h-4 w-4" />
              Poin Kunci Panduan NIH
            </h2>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-foreground">
              {mod.keyPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>
        </FadeUp>

        <FadeUp index={2}>
          <section className="surface-card space-y-2.5 rounded-3xl p-4 sm:p-5">
            <h2 className="font-display text-base font-bold text-foreground">Catatan Praktis</h2>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
              {mod.practicalNotes.map((n, idx) => (
                <li key={idx}>{n}</li>
              ))}
            </ul>

            <div className="pt-2">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Halaman PDF Terkait
              </p>
              <div className="flex flex-wrap gap-1.5">
                {mod.pdfPages.map((pno) => (
                  <a
                    key={pno}
                    href={buildPdfPageUrl(pno)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    <FileText className="h-3 w-3" />
                    PDF hlm. {pno}
                  </a>
                ))}
              </div>
            </div>
          </section>
        </FadeUp>

        <FadeUp index={3}>
          <Link
            to="/chat"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-soft transition hover:bg-primary/90"
          >
            <MessageCircle className="h-4 w-4" />
            Tanya AI Seputar {mod.shortLabel}
          </Link>
        </FadeUp>
      </div>
    </div>
  );
}
