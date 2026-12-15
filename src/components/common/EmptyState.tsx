import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  className,
  children,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[16px] border border-dashed border-line-strong/70 bg-surface-muted/35 px-5 py-8 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
          {icon}
        </div>
      ) : null}
      <p className="font-display text-[13.5px] font-semibold tracking-[-0.01em] text-fg">
        {title}
      </p>
      {description ? (
        <p className="mt-1 max-w-[260px] text-[11.5px] leading-relaxed text-muted">
          {description}
        </p>
      ) : null}
      {children}
    </div>
  );
}
