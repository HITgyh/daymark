import { useEffect, useMemo, useState } from "react";
import { SearchX } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { QuickAdd } from "@/components/widget/QuickAdd";
import { ResizeHandles } from "@/components/widget/ResizeHandles";
import { ViewPicker } from "@/components/widget/ViewPicker";
import { WidgetHeader } from "@/components/widget/WidgetHeader";
import { WidgetSection } from "@/components/widget/WidgetSection";
import { WidgetTaskRow } from "@/components/widget/WidgetTaskRow";
import { useWidgetBounds } from "@/hooks/useWidgetBounds";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { listId, taskDefaults } from "@/lib/taskViews";
import { dayLabel, todayISO } from "@/utils/dates";
import type { Task, TaskView } from "@/types";

export default function WidgetPage() {
  useWidgetBounds();

  const { language, t } = useI18n();
  const widget = useAppStore((state) => state.widget);
  const categories = useAppStore((state) => state.categories);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  const today = widget?.today ?? todayISO();
  const tasks = useAppStore(state => state.tasks);
  const loadTasks = useAppStore(state => state.loadTasks);
  const loading = useAppStore(state => state.tasksLoading);
  const [selected, setSelected] = useState(() => localStorage.getItem("daymark.view") ?? "today");
  const view: TaskView = selected === "upcoming" || selected === "unscheduled" || selected === "all"
    ? selected : categories.some(c => c.id === listId(selected)) ? selected as TaskView : "today";
  const [loaded, setLoaded] = useState<TaskView>("today");

  function switchView(next: string) {
    setSearch("");
    setSelected(next);
    localStorage.setItem("daymark.view", next);
  }

  useEffect(() => {
    if (view === "today") return;
    let active = true;
    void loadTasks({
      categoryId: listId(view),
      unscheduled: view === "unscheduled",
      fromDate: view === "upcoming" ? taskDefaults(view, today).dueDate : undefined,
      includeCompleted: false,
      orderByDue: true,
    }).then(() => { if (active) setLoaded(view); });
    return () => { active = false; };
  }, [view, today, loadTasks]);

  const term = search.trim().toLowerCase();

  const categoryNames = useMemo(
    () =>
      new Map(
        categories.map((category) => [
          category.id,
          categoryDisplayName(category, language),
        ]),
      ),
    [categories, language],
  );

  const taskCountLabel = (count: number) =>
    t(count === 1 ? "widget.taskCount.one" : "widget.taskCount.other", {
      count,
    });

  const matches = (task: Task) =>
    !term ||
    task.title.toLowerCase().includes(term) ||
    task.description.toLowerCase().includes(term) ||
    (categoryNames.get(task.categoryId)?.toLowerCase().includes(term) ?? false);

  if (!widget) {
    return (
      <div className="h-full w-full">
        <div className="widget-surface flex h-full items-center justify-center rounded-[18px]">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
        </div>
      </div>
    );
  }

  const todayTasks = widget.todayTasks.filter(matches);
  const overdueTasks = widget.overdueTasks.filter(matches);
  const upcomingGroups = widget.upcomingGroups
    .map((group) => ({ ...group, tasks: group.tasks.filter(matches) }))
    .filter((group) => group.tasks.length > 0);
  const visibleCount =
    todayTasks.length +
    overdueTasks.length +
    upcomingGroups.reduce((sum, group) => sum + group.tasks.length, 0);
  const progress =
    widget.todayTotal > 0
      ? (widget.todayCompleted / widget.todayTotal) * 100
      : undefined;

  const filtered = tasks.filter(matches);
  const pending = todayTasks.filter(task => task.status === "pending");
  const completed = todayTasks.filter(task => task.status === "completed");
  const showEmptyResults = Boolean(term) && visibleCount === 0;

  return (
    <div className="h-full w-full">
      <div className="widget-surface relative flex h-full flex-col overflow-hidden rounded-[18px] animate-fade-in">
        <ResizeHandles />
        <WidgetHeader
          today={today}
          searchOpen={searchOpen}
          search={search}
          onSearchOpenChange={(open) => {
            setSearchOpen(open);
            if (!open) setSearch("");
          }}
          onSearchChange={setSearch}
        />

        <div className="relative flex min-h-0 flex-1 flex-col">
          <ViewPicker view={view} categories={categories} onChange={switchView} />

        <main key={view} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2 pt-1">
          {view !== "today" ? (
            loaded !== view || loading ? <div className="mx-auto my-4 h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" /> :
            filtered.length ? filtered.map(task => (
              <WidgetTaskRow key={task.id} task={task} showDate
                overdue={!!task.dueDate && task.dueDate < today} />
            )) : <p className="py-6 text-center text-xs text-muted">{t(term ? "widget.noMatchingTasks" : "views.empty")}</p>
          ) : <>
          {showEmptyResults ? (
            <div className="px-1 pt-2">
              <EmptyState
                icon={<SearchX size={18} />}
                title={t("widget.noMatchingTasks")}
                description={t("widget.nothingMatches", {
                  term: search.trim(),
                })}
              />
            </div>
          ) : null}

          {todayTasks.length || !term ? (
            <WidgetSection
              title={t("widget.today")}
              detail={
                widget.todayTotal > 0
                  ? t("widget.completedProgress", {
                      done: widget.todayCompleted,
                      total: widget.todayTotal,
                    })
                  : undefined
              }
              progress={progress}
            >
              {pending.map(task => <WidgetTaskRow key={task.id} task={task} />)}
              {completed.length > 0 && (
                <details key={term} open={!!term}>
                  <summary className="cursor-pointer px-2 py-1 text-xs text-muted">
                    {t("allTasks.completed")} · {completed.length}
                  </summary>
                  {completed.map(task => <WidgetTaskRow key={task.id} task={task} />)}
                </details>
              )}
              {!widget.hasTodayPlans && <p className="px-2 py-1 text-xs text-muted">{t("widget.nothingToday")}</p>}
            </WidgetSection>
          ) : null}

          {overdueTasks.length > 0 && (
            <WidgetSection title={t("widget.overdue")} detail={taskCountLabel(overdueTasks.length)} className="pt-3">
              {overdueTasks.map(task => <WidgetTaskRow key={task.id} task={task} overdue />)}
            </WidgetSection>
          )}
          {upcomingGroups.map(group => (
            <WidgetSection key={group.date} className="pt-3"
              title={group.date.slice(0, 4) === today.slice(0, 4) ? dayLabel(group.date, today, language) : group.date}
              detail={taskCountLabel(group.tasks.length)}>
              {group.tasks.map(task => <WidgetTaskRow key={task.id} task={task} />)}
            </WidgetSection>
          ))}
          {!term && upcomingGroups.reduce((n, group) => n + group.tasks.length, 0) === 6 && (
            <button type="button" className="w-full py-3 text-xs text-accent hover:underline"
              onClick={() => switchView("upcoming")}>{t("views.more")}</button>
          )}
          </>}
        </main>
        </div>

        <QuickAdd view={view} today={today} />
      </div>
    </div>
  );
}
