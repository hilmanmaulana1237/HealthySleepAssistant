import { Moon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export const SPLASH_LAST_ACTIVE_KEY = "healthysleep-last-active";
export const SPLASH_INACTIVITY_MS = 20 * 60 * 1000;

export function shouldShowSplash(
  lastActiveRaw: string | null,
  now = Date.now(),
  forceSplash = false,
): boolean {
  if (forceSplash) return true;
  if (!lastActiveRaw) return true;
  const ts = Number(lastActiveRaw);
  if (!Number.isFinite(ts) || ts <= 0) return true;
  return now - ts >= SPLASH_INACTIVITY_MS;
}

export function SplashScreen({
  pathname,
  onStatusChange,
}: {
  pathname: string;
  onStatusChange?: (status: { checked: boolean; visible: boolean }) => void;
}) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const lastActiveRef = useRef<number>(0);
  const lastWriteRef = useRef<number>(0);

  const report = useCallback(
    (isVisible: boolean) => {
      onStatusChange?.({ checked: true, visible: isVisible });
    },
    [onStatusChange],
  );

  const markActive = useCallback((forceWrite = false) => {
    const now = Date.now();
    lastActiveRef.current = now;
    if (forceWrite || now - lastWriteRef.current >= 10_000) {
      lastWriteRef.current = now;
      try {
        localStorage.setItem(SPLASH_LAST_ACTIVE_KEY, String(now));
      } catch {
        /* ignore storage error */
      }
    }
  }, []);

  const dismiss = useCallback(() => {
    setFading(true);
    markActive(true);
    window.setTimeout(() => {
      setVisible(false);
      setFading(false);
      report(false);
    }, 380);
  }, [markActive, report]);

  useEffect(() => {
    const force = new URLSearchParams(window.location.search).get("splash") === "1";
    // Never block direct entry into /chat unless explicitly requested via ?splash=1
    if (pathname.startsWith("/chat") && !force) {
      markActive(true);
      setVisible(false);
      report(false);
      return;
    }

    let raw: string | null = null;
    try {
      raw = localStorage.getItem(SPLASH_LAST_ACTIVE_KEY);
    } catch {
      raw = null;
    }

    if (shouldShowSplash(raw, Date.now(), force)) {
      setVisible(true);
      setFading(false);
      report(true);
    } else {
      markActive(true);
      report(false);
    }
  }, [markActive, pathname, report]);

  useEffect(() => {
    if (!visible) return;
    const fadeTimer = window.setTimeout(() => dismiss(), 2100);
    return () => window.clearTimeout(fadeTimer);
  }, [visible, dismiss]);

  useEffect(() => {
    if (visible) return undefined;
    const onActivity = () => markActive(false);
    const checkIdle = () => {
      if (pathname.startsWith("/chat")) return;
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(SPLASH_LAST_ACTIVE_KEY);
      } catch {
        stored = String(lastActiveRef.current || Date.now());
      }
      if (shouldShowSplash(stored, Date.now(), false)) {
        setVisible(true);
        setFading(false);
        report(true);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };

    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity, { passive: true });
    window.addEventListener("touchstart", onActivity, { passive: true });
    window.addEventListener("scroll", onActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(checkIdle, 30_000);

    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("touchstart", onActivity);
      window.removeEventListener("scroll", onActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [visible, markActive, pathname, report]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Splash screen HealthySleep Assistant"
      onClick={dismiss}
      className={`fixed inset-y-0 left-1/2 z-[100] flex w-full max-w-[440px] -translate-x-1/2 cursor-pointer flex-col justify-between overflow-hidden bg-hero text-primary-foreground transition-all duration-500 ease-out sm:inset-y-3 sm:rounded-[2.25rem] sm:shadow-2xl ${
        fading ? "pointer-events-none scale-[1.03] opacity-0" : "scale-100 opacity-100"
      }`}
    >
      <div aria-hidden="true" className="pattern absolute inset-0 opacity-50" />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -right-14 top-10 h-56 w-56 rounded-full bg-accent/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -left-16 bottom-16 h-52 w-52 rounded-full bg-indigo-400/20 blur-3xl"
      />

      <div className="animate-fade-up relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-3xl border border-primary-foreground/20 bg-primary-foreground/15 shadow-soft backdrop-blur-md">
          <Moon className="h-8 w-8 text-accent" />
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight">
          HealthySleep Assistant
        </h1>
        <p className="mt-1.5 text-xs font-medium text-primary-foreground/85">
          Edukasi Kesehatan Tidur Berbasis Panduan NIH (2011)
        </p>
        <span className="mt-4 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-[10px] font-semibold tracking-wider text-accent">
          RAG · FAISS · GEMINI
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-2 px-6 pb-9 pt-6">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
          className="rounded-full border border-primary-foreground/25 bg-primary-foreground/15 px-4 py-1.5 text-[11px] font-semibold text-primary-foreground backdrop-blur-md transition hover:bg-primary-foreground/25"
        >
          Ketuk untuk masuk
        </button>
      </div>
    </div>
  );
}
