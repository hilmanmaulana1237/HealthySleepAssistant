import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  BookOpen,
  FileText,
  Home,
  MessageCircle,
  Moon,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { GuidedTour } from "@/components/GuidedTour";
import { SplashScreen } from "@/components/SplashScreen";

const NAV_ITEMS = [
  { to: "/", label: "Beranda", icon: Home },
  { to: "/edukasi", label: "Edukasi", icon: BookOpen },
  { to: "/cek-tidur", label: "Cek Tidur", icon: Activity },
  { to: "/chat", label: "Tanya AI", icon: MessageCircle },
  { to: "/sumber", label: "Sumber", icon: FileText },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [splashState, setSplashState] = useState({ checked: false, visible: false });
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOffline(!navigator.onLine);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleSplashStatus = useCallback((status: { checked: boolean; visible: boolean }) => {
    setSplashState(status);
  }, []);

  const activeIndex = useMemo(() => {
    const idx = NAV_ITEMS.findIndex((item) =>
      item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
    );
    return idx >= 0 ? idx : 0;
  }, [pathname]);

  const ActiveIcon = NAV_ITEMS[activeIndex]!.icon;
  const slotCenterExpr = `20px + (100% - 40px) * ${(activeIndex + 0.5) / 5}`;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_oklch(0.91_0.04_280),_oklch(0.955_0.015_278))] font-sans sm:py-3">
      <SplashScreen pathname={pathname} onStatusChange={handleSplashStatus} />
      <GuidedTour enabled={splashState.checked && !splashState.visible} />

      <div className="relative mx-auto flex min-h-screen w-full max-w-[440px] flex-col overflow-x-hidden bg-background pb-28 shadow-[0_24px_70px_-20px_rgba(32,34,92,0.26)] sm:min-h-[calc(100vh-1.5rem)] sm:rounded-[2.25rem] sm:border sm:border-border/80">
        {isOffline && splashState.checked && !splashState.visible && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-center gap-1.5 border-b border-indigo-400/30 bg-indigo-950 px-3 py-1.5 text-[11px] font-medium text-indigo-100 sm:rounded-t-[2.25rem]"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="truncate">
              Mode Offline · Modul Edukasi &amp; Cek Tidur tetap dapat diakses
            </span>
          </div>
        )}

        <main className="min-w-0 flex-1">
          <div key={pathname} className="animate-page-enter min-w-0 flex-1">
            {children}
          </div>
        </main>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-2.5 left-1/2 z-30 w-[calc(100%-1.25rem)] max-w-[420px] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="relative h-[74px] w-full [filter:drop-shadow(0_10px_24px_rgba(32,34,92,0.16))]">
          <div className="pointer-events-none absolute inset-0 flex overflow-hidden rounded-[1.5rem]">
            <div
              className="h-full bg-card transition-[width] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{ width: `calc(${slotCenterExpr} - 38px)` }}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 76 74"
              preserveAspectRatio="none"
              className="h-full w-[76px] shrink-0 text-card"
            >
              <path
                fill="currentColor"
                d="M0 0 C8 0 12 13 17 22 C23 32 30 35 38 35 C46 35 53 32 59 22 C64 13 68 0 76 0 L76 74 L0 74 Z"
              />
            </svg>
            <div className="h-full flex-1 bg-card" />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-[18px] z-20 grid h-[48px] w-[48px] place-items-center rounded-full bg-card shadow-[0_8px_20px_-6px_rgba(44,46,120,0.42)] ring-1 ring-border/40 transition-[left] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
            style={{ left: `calc(${slotCenterExpr} - 24px)` }}
          >
            <span className="relative grid h-[38px] w-[38px] place-items-center rounded-full bg-gradient-to-br from-primary via-[#3d4094] to-[#6868c7] text-primary-foreground shadow-inner">
              <ActiveIcon className="h-[18px] w-[18px]" strokeWidth={2.3} />
            </span>
          </div>

          <div className="relative z-10 grid h-full grid-cols-5 px-5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }, idx) => {
              const isActive = idx === activeIndex;
              return (
                <Link
                  key={to}
                  to={to}
                  activeOptions={{ exact: to === "/" }}
                  aria-current={isActive ? "page" : undefined}
                  className="group relative flex min-h-[44px] flex-col items-center justify-end pb-2.5 pt-1"
                >
                  <span
                    className={`relative mb-1 transition-all duration-300 ${
                      isActive
                        ? "-translate-y-4 scale-75 opacity-0"
                        : "text-foreground/75 group-hover:text-primary group-active:scale-90"
                    }`}
                  >
                    <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
                  </span>
                  <span
                    className={`whitespace-nowrap text-[10.5px] leading-snug transition-colors ${
                      isActive ? "font-bold text-foreground" : "font-medium text-muted-foreground"
                    }`}
                  >
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}

export function PageHeader({ title, sub, badge }: { title: string; sub?: string; badge?: string }) {
  return (
    <header className="relative overflow-hidden rounded-b-[1.75rem] bg-hero px-5 pb-6 pt-6 text-primary-foreground shadow-soft">
      <div aria-hidden="true" className="pattern absolute inset-0 opacity-40" />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-accent/25 blur-2xl"
      />
      <div className="relative">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold tracking-[0.14em]">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary-foreground/15 backdrop-blur-sm">
              <Moon className="h-4 w-4 text-accent" />
            </span>
            HEALTHYSLEEP
          </div>
          {badge ? (
            <span className="inline-flex max-w-[58%] items-center gap-1.5 truncate rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-2.5 py-1 text-[10px] font-semibold text-primary-foreground/95 backdrop-blur-sm">
              <Sparkles className="h-3 w-3 shrink-0 text-accent" />
              <span className="truncate">{badge}</span>
            </span>
          ) : (
            <Sparkles className="h-5 w-5 text-accent" />
          )}
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="mt-1.5 text-xs leading-relaxed text-primary-foreground/85">{sub}</p>}
      </div>
    </header>
  );
}
