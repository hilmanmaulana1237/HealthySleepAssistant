import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlarmClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Moon,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { FadeUp, SmoothProgress } from "@/components/Motion";
import { buildPdfPageUrl } from "@/lib/chat-contract";
import { downloadSleepDiaryTemplatePdf } from "@/lib/sleep-diary-pdf";
import {
  AGE_SLEEP_SPECS,
  computeBedtimeRecommendation,
  HYGIENE_CHECKLIST,
  type AgeGroupId,
} from "@/lib/sleep-education";

export const Route = createFileRoute("/cek-tidur")({
  head: () => ({
    meta: [
      { title: "Cek Tidur & Sleep Diary — HealthySleep Assistant" },
      {
        name: "description",
        content:
          "Simulasi jadwal tidur berdasarkan durasi NIH 2011, checklist sleep hygiene, dan unduh template Sleep Diary PDF.",
      },
    ],
  }),
  component: CekTidurPage,
});

export function CekTidurPage() {
  const [tab, setTab] = useState<"jadwal" | "hygiene">("jadwal");
  const [ageId, setAgeId] = useState<AgeGroupId>("dewasa");
  const [wakeTime, setWakeTime] = useState("05:30");
  const [checkedHygiene, setCheckedHygiene] = useState<Record<string, boolean>>({});

  const activeAge = AGE_SLEEP_SPECS.find((a) => a.id === ageId) ?? AGE_SLEEP_SPECS[0]!;
  const schedule = useMemo(
    () => computeBedtimeRecommendation(wakeTime, activeAge.recommendedHours),
    [wakeTime, activeAge.recommendedHours],
  );

  const completedCount = Object.values(checkedHygiene).filter(Boolean).length;
  const hygienePercent = Math.round((completedCount / HYGIENE_CHECKLIST.length) * 100);

  const toggleHygiene = (id: string) => {
    setCheckedHygiene((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDownloadDiary = () => {
    try {
      downloadSleepDiaryTemplatePdf();
      toast.success("Template Sleep Diary PDF berhasil diunduh.");
    } catch {
      toast.error("Gagal membuat file PDF di browser.");
    }
  };

  return (
    <div className="pb-8">
      <PageHeader
        title="Cek Tidur"
        sub="Simulasi jadwal tidur edukatif, sleep hygiene & Sleep Diary"
        badge="Edukasi NIH 2011"
      />

      <div className="space-y-4 p-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl border bg-card p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab("jadwal")}
            className={`min-h-[40px] rounded-xl px-3 py-2 text-xs font-bold transition ${
              tab === "jadwal"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Kalkulator Jadwal
          </button>
          <button
            type="button"
            onClick={() => setTab("hygiene")}
            className={`min-h-[40px] rounded-xl px-3 py-2 text-xs font-bold transition ${
              tab === "hygiene"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sleep Hygiene &amp; Diary
          </button>
        </div>

        {tab === "jadwal" ? (
          <FadeUp index={0} className="space-y-4">
            <section
              data-tour="sleep-calc"
              className="surface-card space-y-4 rounded-3xl p-4 sm:p-5"
            >
              <div>
                <p className="text-xs font-semibold text-foreground">Pilih Kelompok Usia</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {AGE_SLEEP_SPECS.map((spec) => {
                    const active = spec.id === ageId;
                    return (
                      <button
                        key={spec.id}
                        type="button"
                        onClick={() => setAgeId(spec.id)}
                        className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "bg-background/60 text-foreground hover:bg-secondary"
                        }`}
                      >
                        {spec.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <AlarmClock className="h-3.5 w-3.5 text-primary" />
                  Target Jam Bangun Pagi
                </span>
                <input
                  type="time"
                  aria-label="Target jam bangun pagi"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value || "06:00")}
                  className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm font-semibold outline-none focus:border-primary"
                />
              </label>
            </section>

            <section className="rounded-3xl bg-hero p-5 text-primary-foreground shadow-soft">
              <div className="flex items-center justify-between text-xs text-primary-foreground/85">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Moon className="h-4 w-4 text-accent" />
                  Estimasi Jam Mulai Tidur
                </span>
                <a
                  href={buildPdfPageUrl(activeAge.pdfPage)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-primary-foreground/25"
                >
                  PDF hlm. {activeAge.pdfPage}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <p className="mt-2 font-display text-4xl font-bold tracking-tight">
                {schedule.bedtime}
              </p>
              <p className="mt-1 text-xs text-primary-foreground/85">
                Durasi acuan: <strong>{activeAge.recommendedHours} jam</strong> (~
                {schedule.cyclesApprox} siklus REM/non-REM). Mulai relaksasi tanpa layar sejak{" "}
                <strong>{schedule.windDownTime}</strong>.
              </p>
            </section>
          </FadeUp>
        ) : (
          <FadeUp index={0} className="space-y-4">
            <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Checklist Sleep Hygiene
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    Berdasarkan tips tidur sehat NIH (hlm. 27–35)
                  </p>
                </div>
                <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-primary">
                  {completedCount}/{HYGIENE_CHECKLIST.length}
                </span>
              </div>

              <SmoothProgress percent={hygienePercent} />

              <div className="space-y-2 pt-1">
                {HYGIENE_CHECKLIST.map((item) => {
                  const checked = Boolean(checkedHygiene[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleHygiene(item.id)}
                      className={`flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left text-xs transition ${
                        checked
                          ? "border-primary/40 bg-secondary/70 text-foreground"
                          : "bg-background/60 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          checked ? "text-primary" : "text-muted-foreground/50"
                        }`}
                      />
                      <span className="flex-1 leading-snug">{item.label}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-primary">
                        hlm. {item.pdfPage}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-5">
              <div className="flex items-start gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Template Sleep Diary (Jurnal Tidur)
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Panduan NIH menyarankan mencatat pola tidur pagi &amp; malam selama ~1 minggu
                    sebelum berkonsultasi dengan dokter.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadDiary}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90"
                >
                  <Download className="h-4 w-4" />
                  Unduh Template PDF
                </button>
                <a
                  href={buildPdfPageUrl(60)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
                >
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  Contoh Asli (hlm. 60)
                </a>
              </div>
            </section>
          </FadeUp>
        )}

        <FadeUp index={1}>
          <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-3.5 text-xs text-indigo-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="leading-relaxed">
                Data simulasi dan checklist hanya diproses sementara di memori halaman ini (tidak
                disimpan ke server maupun penyimpanan persisten).
              </p>
              <Link
                to="/chat"
                className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Ada pertanyaan? Buka Tanya AI
              </Link>
            </div>
          </div>
        </FadeUp>
      </div>
    </div>
  );
}
