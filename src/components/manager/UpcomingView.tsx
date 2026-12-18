import { useEffect, useMemo, useState } from "react";
import { CalendarRange } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { TaskLine } from "@/components/manager/TaskLine";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { addDaysISO, dayLabel, shortDate, todayISO, weekdayName } from "@/utils/dates";
import { cn } from "@/lib/utils";
import type { Task } from "@/types";

interface TaskGroup {
  date: string;
  items: Task[];
}

function groupByDueDate(tasks: Task[]): TaskGroup[] {
  const groups: TaskGroup[] = [];
  const indexByDate = new Map<string, number>();

  for (const task of tasks) {
    if (!task.dueDate) continue;
    const existing = indexByDate.get(task.dueDate);
    if (existing === undefined) {
      indexByDate.set(task.dueDate, groups.length);
      groups.push({ date: task.dueDate, items: [task] });
    } else {
      groups[existing].items.push(task);
    }
  }

  return groups;
}

export function UpcomingView() {
  const today = useAppStore((state) => state.widget?.today) ?? todayISO();
  const openEditor = useAppStore((state) => state.openEditor);
  const tasks = useAppStore((state) => state.tasks);
  const tasksLoading = useAppStore((state) => state.tasksLoading);
  const loadTasks = useAppStore((state) => state.loadTasks);
  const { language, t } = useI18n();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const from = addDaysISO(today, 1);
    void loadTasks({
      fromDate: from,
      includeCompleted: false,
      orderByDue: true,
    }).then(() => setLoaded(true));
  }, [loadTasks, today]);

  const groups = useMemo(() => groupByDueDate(tasks), [tasks]);

  if (!loaded) {
    return (
      <div className="card-surface flex items-center justify-center rounded-[16px] py-14">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<CalendarRange size={18} />}
        title={t("upcomingView.emptyTitle")}
        description={t("upcomingView.emptyDescription")}
      />
    );
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const label = dayLabel(group.date, todayISO(), language);
        const nearLabels = [
          t("date.today"),
          t("date.tomorrow"),
          t("date.yesterday"),
        ];
        const heading = nearLabels.includes(label)
          ? label
          : weekdayName(group.date, language);
        const countLabel =
          group.items.length === 1
            ? t("widget.taskCount.one", { count: group.items.length })
            : t("widget.taskCount.other", { count: group.items.length });
        return (
        <section key={group.date}>
          <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
            <div className="flex items-baseline gap-2">
              <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em] text-fg">
                {heading}
              </h2>
              <span className="text-[11.5px] text-subtle">
                {group.date.slice(0, 4) === today.slice(0, 4) ? shortDate(group.date, language) : group.date}
              </span>
            </div>
            <button type="button" className="ml-auto text-xs text-accent hover:underline"
              onClick={() => openEditor(null, "", { dueDate: group.date })}>
              + {t("manager.newTask")}
            </button>
            <span className="count-pill">
              {countLabel}
            </span>
          </div>

          <div
            className={cn(
              "card-surface divide-y divide-line/60 overflow-hidden rounded-[16px] transition-opacity duration-150",
              tasksLoading && "opacity-60",
            )}
          >
            {group.items.map((task) => (
              <TaskLine key={task.id} task={task} />
            ))}
          </div>
        </section>
        );
      })}
    </div>
  );
}
