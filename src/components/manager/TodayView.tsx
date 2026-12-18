import { CalendarDays } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { TaskLine } from "@/components/manager/TaskLine";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";

export function TodayView() {
  const widget = useAppStore(state => state.widget);
  const { t } = useI18n();
  if (!widget) {
    return (
      <div className="card-surface flex items-center justify-center rounded-[16px] py-14">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    );
  }

  const tasks = widget.todayTasks;
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === "completed").length;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  if (total === 0 && !widget.overdueTasks.length) {
    return (
      <EmptyState
        icon={<CalendarDays size={18} />}
        title={t("todayView.emptyTitle")}
        description={t("todayView.emptyDescription")}
      />
    );
  }

  return (
    <div>
      {widget.overdueTasks.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-2 px-1 text-sm font-semibold text-muted">{t("widget.overdue")}</h2>
          <div className="card-surface divide-y divide-line/60 rounded-[16px]">
            {widget.overdueTasks.map(task => <TaskLine key={task.id} task={task} />)}
          </div>
        </section>
      )}
      {total > 0 && <div className="card-surface mb-4 flex items-center gap-4 rounded-[14px] px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <span className="text-[11.5px] text-muted">
              {t("todayView.dailyProgress")}
            </span>
            <span className="text-[11.5px] tabular-nums text-muted">
              <span className="font-medium text-fg">{completed}</span>{" "}
              {t("todayView.ofTotal", { total })}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line/60">
            <div
              className="h-full rounded-full bg-accent-solid transition-[width] duration-500 ease-out"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
        <span className="count-pill px-2 py-1 text-[11px]">
          {Math.round(progress)}%
        </span>
      </div>}

      <div
        className={cn(
          "card-surface divide-y divide-line/60 overflow-hidden rounded-[16px] transition-opacity duration-150",

        )}
      >
        {tasks.map((task) => (
          <TaskLine key={task.id} task={task} />
        ))}
      </div>
    </div>
  );
}
