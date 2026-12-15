import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function WidgetSection({
  title,
  detail,
  progress,
  className,
  children,
}: {
  title: string;
  detail?: string;
  progress?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("pt-1", className)}>
      <div className="flex items-center justify-between gap-2 px-2">
        <h2 className="eyebrow">{title}</h2>
        {detail ? <span className="count-pill">{detail}</span> : null}
      </div>
      {progress !== undefined ? (
        <div className="mx-2 mb-1.5 mt-2 h-[3px] overflow-hidden rounded-full bg-line/70">
          <div
            className="h-full rounded-full bg-accent-solid transition-[width] duration-500 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      ) : null}
      <div className="mt-1.5 space-y-0.5">{children}</div>
    </section>
  );
}
