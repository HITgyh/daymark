import type { CSSProperties } from "react";
import { useI18n } from "@/lib/useI18n";
import type { Priority } from "@/types";

const labelKeys = {
  low: "priority.low",
  medium: "priority.medium",
  high: "priority.high",
} as const;

export function PriorityBadge({
  priority,
  showLabel = true,
  className = "",
}: {
  priority: Priority;
  showLabel?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const label = t(labelKeys[priority]);
  const style = {
    "--pri-color": `var(--priority-${priority})`,
  } as CSSProperties;

  if (!showLabel) {
    return (
      <span
        className={`inline-flex items-center ${className}`}
        title={t("priority.title", { label })}
      >
        <span
          aria-hidden="true"
          className="inline-block h-[6px] w-[6px] rounded-full"
          style={{ backgroundColor: `var(--priority-${priority})` }}
        />
      </span>
    );
  }

  return (
    <span
      className={`priority-pill ${className}`}
      style={style}
      title={t("priority.title", { label })}
    >
      <span
        aria-hidden="true"
        className="inline-block h-[5px] w-[5px] rounded-full bg-current"
      />
      {label}
    </span>
  );
}
