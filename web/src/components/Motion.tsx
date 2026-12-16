import { cn } from "@/lib/utils";
import type { CSSProperties, ReactNode } from "react";

export function FadeUp({
  children,
  index = 0,
  className,
}: {
  children: ReactNode;
  index?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("animate-fade-up min-w-0 max-w-full", className)}
      style={{ "--stagger": index } as CSSProperties}
    >
      {children}
    </div>
  );
}

export function SmoothProgress({
  percent,
  barClassName,
  trackClassName,
}: {
  percent: number;
  barClassName?: string;
  trackClassName?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-secondary", trackClassName)}>
      <div
        className={cn(
          "h-full rounded-full bg-primary transition-[width] duration-700 ease-out",
          barClassName,
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
