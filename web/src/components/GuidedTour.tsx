import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Lock,
  MousePointerClick,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const TOUR_DONE_KEY = "healthysleep-tour-done";

interface TourStep {
  path: "/" | "/edukasi" | "/cek-tidur" | "/chat";
  target: string;
  targetLabel: string;
  title: string;
  desc: string;
  tryHint: string;
  cta: string;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    path: "/",
    target: "home-age",
    targetLabel: "Panduan Durasi Tidur",
    title: "1. Cek Kebutuhan Tidur",
    desc: "Ketuk salah satu kelompok usia yang disorot di Beranda untuk melihat ringkasan kebutuhan tidur menurut panduan NIH (2011).",
    tryHint: "Ketuk salah satu tombol usia di area sorotan",
    cta: "Lanjut: Edukasi",
  },
  {
    path: "/edukasi",
    target: "edukasi-filter",
    targetLabel: "Filter Modul Edukasi",
    title: "2. Jelajahi Materi Edukasi",
    desc: "Pilih kategori atau cari topik seperti tahapan tidur, sleep hygiene, hingga gangguan tidur dari panduan NIH.",
    tryHint: "Ketuk salah satu kategori atau ketik kata kunci",
    cta: "Lanjut: Cek Tidur",
  },
  {
    path: "/cek-tidur",
    target: "sleep-calc",
    targetLabel: "Kalkulator Tidur",
    title: "3. Simulasi Jadwal & Hygiene",
    desc: "Pilih kelompok usia atau ubah jam bangun yang disorot untuk melihat estimasi waktu tidur dan checklist kebiasaan sehat.",
    tryHint: "Pilih usia atau ubah jam bangun di area sorotan",
    cta: "Lanjut: Tanya AI",
  },
  {
    path: "/chat",
    target: "chat-input",
    targetLabel: "Kolom Tanya AI",
    title: "4. Tanya AI Berbasis PDF NIH",
    desc: "Ketik pertanyaan kesehatan tidur atau pilih Pertanyaan Cepat untuk memperoleh penjelasan Bahasa Indonesia beserta halaman PDF rujukan.",
    tryHint: "Ketik pertanyaan atau ketuk Pertanyaan Cepat",
    cta: "Selesai & Mulai",
  },
];

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
}

export function startGuidedTour() {
  try {
    localStorage.removeItem(TOUR_DONE_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("healthysleep-tour-start"));
}

export function GuidedTour({ enabled }: { enabled: boolean }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [triedSteps, setTriedSteps] = useState<Record<number, boolean>>({});
  const [rect, setRect] = useState<SpotRect | null>(null);
  const [tipHeight, setTipHeight] = useState(210);
  const [viewport, setViewport] = useState({ w: 440, h: 844 });
  const autoOpenedRef = useRef(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const stepStateRef = useRef({ step: 0, target: TOUR_STEPS[0]!.target });

  const current = TOUR_STEPS[step]!;
  const isTried = Boolean(triedSteps[step]);
  stepStateRef.current = { step, target: current.target };

  useEffect(() => {
    if (!enabled || pathname.startsWith("/chat") || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    try {
      const done = localStorage.getItem(TOUR_DONE_KEY);
      if (!done) {
        setStep(0);
        setTriedSteps({});
        setOpen(true);
      }
    } catch {
      /* ignore */
    }
  }, [enabled, pathname]);

  useEffect(() => {
    const onReplay = () => {
      autoOpenedRef.current = true;
      setStep(0);
      setTriedSteps({});
      setOpen(true);
      void navigate({ to: "/" });
    };
    window.addEventListener("healthysleep-tour-start", onReplay);
    return () => window.removeEventListener("healthysleep-tour-start", onReplay);
  }, [navigate]);

  const measureTarget = useCallback(() => {
    if (typeof window === "undefined") return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(`[data-tour="${current.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
    });
  }, [current.target]);

  useEffect(() => {
    if (!open || !enabled) return;

    let rafId = 0;
    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureTarget);
    };

    const scrollTimer = window.setTimeout(() => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      scheduleMeasure();
    }, 120);

    scheduleMeasure();
    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, { passive: true, capture: true });

    const observer = new MutationObserver(scheduleMeasure);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(scrollTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, { capture: true });
      observer.disconnect();
    };
  }, [open, enabled, pathname, current.target, measureTarget]);

  useLayoutEffect(() => {
    if (!open || !tooltipRef.current) return;
    const h = tooltipRef.current.offsetHeight;
    if (h > 0) setTipHeight(h);
  }, [open, step, isTried, rect]);

  useEffect(() => {
    if (!open || !enabled) return;

    const markTried = (activeStep: number) => {
      setTriedSteps((prev) => (prev[activeStep] ? prev : { ...prev, [activeStep]: true }));
    };

    const onInteract = (ev: Event) => {
      const { step: activeStep, target } = stepStateRef.current;
      const targetEl = document.querySelector(`[data-tour="${target}"]`);
      if (!targetEl || !(ev.target instanceof Node) || !targetEl.contains(ev.target)) return;

      if (ev.type === "click") {
        const interactive = (ev.target as Element).closest?.(
          'button, input, select, textarea, a, label, [role="tab"], [role="button"]',
        );
        if (!interactive) return;
      }
      markTried(activeStep);
    };

    const onCustomTried = (ev: Event) => {
      const custom = ev as CustomEvent<string>;
      const { step: activeStep, target } = stepStateRef.current;
      if (custom.detail === target) {
        markTried(activeStep);
      }
    };

    document.addEventListener("click", onInteract, { capture: true });
    document.addEventListener("input", onInteract, { capture: true });
    document.addEventListener("change", onInteract, { capture: true });
    document.addEventListener("submit", onInteract, { capture: true });
    window.addEventListener("healthysleep-tour-tried", onCustomTried);

    return () => {
      document.removeEventListener("click", onInteract, { capture: true });
      document.removeEventListener("input", onInteract, { capture: true });
      document.removeEventListener("change", onInteract, { capture: true });
      document.removeEventListener("submit", onInteract, { capture: true });
      window.removeEventListener("healthysleep-tour-tried", onCustomTried);
    };
  }, [open, enabled]);

  const finish = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(TOUR_DONE_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const goToStep = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, targetIdx));
    setStep(clamped);
    void navigate({ to: TOUR_STEPS[clamped]!.path });
  };

  const next = () => {
    if (!isTried) return;
    if (step >= TOUR_STEPS.length - 1) {
      finish();
      void navigate({ to: "/" });
      return;
    }
    goToStep(step + 1);
  };

  if (!open || !enabled) return null;

  const hasSpot = Boolean(rect && rect.width > 0 && rect.height > 0);
  const PAD = 6;
  const TOP_SAFE = 12;
  const BOTTOM_SAFE = 104;
  const cardWidth = Math.min(416, Math.max(280, viewport.w - 24));

  let tipTop = TOP_SAFE;
  let tipLeft = Math.max(12, (viewport.w - cardWidth) / 2);
  let placeAbove = false;
  let arrowX = cardWidth / 2;

  if (hasSpot && rect) {
    const spaceBelow = viewport.h - BOTTOM_SAFE - (rect.bottom + 14);
    const spaceAbove = rect.top - 14 - TOP_SAFE;
    placeAbove = spaceBelow < tipHeight && spaceAbove >= spaceBelow;

    tipTop = placeAbove
      ? Math.max(TOP_SAFE, rect.top - 14 - tipHeight)
      : Math.min(viewport.h - BOTTOM_SAFE - tipHeight, rect.bottom + 14);

    const center = rect.left + rect.width / 2;
    tipLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, center - cardWidth / 2));
    arrowX = Math.max(26, Math.min(cardWidth - 26, center - tipLeft));
  }

  return (
    <>
      {hasSpot && rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[55] rounded-2xl border-2 border-accent shadow-[0_0_0_9999px_rgba(24,25,68,0.52),0_0_0_5px_rgba(180,174,255,0.28)] transition-all duration-300"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        >
          <span className="absolute -top-6 left-1 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground shadow-sm">
            <MousePointerClick className="h-3 w-3" />
            {current.targetLabel}
          </span>
        </div>
      )}

      <div
        ref={tooltipRef}
        role="dialog"
        aria-label="Panduan interaktif HealthySleep"
        style={
          hasSpot
            ? { top: `${tipTop}px`, left: `${tipLeft}px`, width: `${cardWidth}px` }
            : undefined
        }
        className={`animate-fade-up fixed z-[60] transition-all duration-300 ${
          hasSpot ? "" : "left-1/2 top-4 w-[calc(100%-1.5rem)] max-w-[416px] -translate-x-1/2"
        }`}
      >
        {hasSpot && (
          <div
            aria-hidden="true"
            style={{ left: `${arrowX - 7}px` }}
            className={`absolute h-3.5 w-3.5 rotate-45 border-primary/80 bg-card ${
              placeAbove
                ? "-bottom-[7px] border-b-2 border-r-2"
                : "-top-[7px] border-l-2 border-t-2"
            }`}
          />
        )}

        <div className="relative rounded-3xl border-2 border-primary/80 bg-card/98 p-4 shadow-[0_18px_45px_-14px_rgba(32,34,92,0.45)] backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
              <Compass className="h-3 w-3" />
              Tur Fitur ({step + 1}/{TOUR_STEPS.length})
            </span>
            <button
              type="button"
              onClick={finish}
              aria-label="Tutup panduan"
              className="rounded-full p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 className="mt-2 flex items-center gap-1.5 font-display text-base font-bold text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            {current.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{current.desc}</p>

          <div
            className={`mt-2.5 flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold transition-colors ${
              isTried
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700"
                : "border-indigo-300 bg-indigo-50 text-indigo-950"
            }`}
          >
            {isTried ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Sudah dicoba! Klik tombol lanjut.</span>
              </>
            ) : (
              <>
                <MousePointerClick className="h-3.5 w-3.5 shrink-0 animate-bounce text-primary" />
                <span>{current.tryHint}</span>
              </>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((item, idx) => {
                const canJump = idx <= step || Boolean(triedSteps[idx - 1]);
                return (
                  <button
                    key={item.path}
                    type="button"
                    disabled={!canJump}
                    aria-label={`Langkah ${idx + 1}: ${item.title}`}
                    onClick={() => canJump && goToStep(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === step
                        ? "w-5 bg-primary"
                        : canJump
                          ? "w-2 cursor-pointer bg-primary/40 hover:bg-primary/65"
                          : "w-2 cursor-not-allowed bg-primary/15"
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={finish}
                className="cursor-pointer px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Lewati
              </button>
              <button
                type="button"
                disabled={!isTried}
                onClick={next}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isTried ? (
                  <>
                    {current.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    Coba Dulu
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
