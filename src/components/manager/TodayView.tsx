import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { TaskLine } from "@/components/manager/TaskLine";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { todayISO } from "@/utils/dates";
import { cn } from "@/lib/utils";

export function TodayView() {
  const tasks = useAppStore((state) => state.tasks);
  const tasksLoading = useAppStore((state) => state.tasksLoading);
  const loadTasks = useAppStore((state) => state.loadTasks);
  const { t } = useI18n();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const today = todayISO();
    void loadTasks({
      fromDate: today,
      toDate: today,
      includeCompleted: true,
    }).then(() => setLoaded(true));
  }, [loadTasks]);

  if (!loaded) {
    return (
      <div className="card-surface flex items-center justify-center rounded-[16px] py-14">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    );
  }

  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === "completed").length;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  if (total === 0) {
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
      <div className="card-surface mb-4 flex items-center gap-4 rounded-[14px] px-4 py-3.5">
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
      </div>

      <div
        className={cn(
          "card-surface divide-y divide-line/60 overflow-hidden rounded-[16px] transition-opacity duration-150",
          tasksLoading && "opacity-60",
        )}
      >
        {tasks.map((task) => (
          <TaskLine key={task.id} task={task} />
        ))}
      </div>
    </div>
  );
}
