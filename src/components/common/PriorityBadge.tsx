import type { CSSProperties } from "react";
import type { Priority } from "@/types";

const labels: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function PriorityBadge({
  priority,
  showLabel = true,
  className = "",
}: {
  priority: Priority;
  showLabel?: boolean;
  className?: string;
}) {
  const style = {
    "--pri-color": `var(--priority-${priority})`,
  } as CSSProperties;

  if (!showLabel) {
    return (
      <span
        className={`inline-flex items-center ${className}`}
        title={`${labels[priority]} priority`}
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
      title={`${labels[priority]} priority`}
    >
      <span
        aria-hidden="true"
        className="inline-block h-[5px] w-[5px] rounded-full bg-current"
      />
      {labels[priority]}
    </span>
  );
}
