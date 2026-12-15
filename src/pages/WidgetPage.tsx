import { useMemo, useState } from "react";
import { SearchX, Sparkles } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { QuickAdd } from "@/components/widget/QuickAdd";
import { ResizeHandles } from "@/components/widget/ResizeHandles";
import { WidgetHeader } from "@/components/widget/WidgetHeader";
import { WidgetSection } from "@/components/widget/WidgetSection";
import { WidgetTaskRow } from "@/components/widget/WidgetTaskRow";
import { useWidgetBounds } from "@/hooks/useWidgetBounds";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { dayLabel, shortDate, todayISO } from "@/utils/dates";
import type { Task } from "@/types";

export default function WidgetPage() {
  useWidgetBounds();

  const { language, t } = useI18n();
  const widget = useAppStore((state) => state.widget);
  const categories = useAppStore((state) => state.categories);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  const today = widget?.today ?? todayISO();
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

  const showTodaySection = widget.hasTodayPlans || !term;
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

        <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2 pt-1">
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

          {showTodaySection ? (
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
              {widget.hasTodayPlans ? (
                todayTasks.length > 0 ? (
                  todayTasks.map((task) => (
                    <WidgetTaskRow key={task.id} task={task} />
                  ))
                ) : null
              ) : (
                <div className="mx-1 mt-1 rounded-[14px] border border-dashed border-line-strong/60 bg-surface-muted/35 px-4 py-6 text-center">
                  <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Sparkles size={16} strokeWidth={1.9} />
                  </div>
                  <p className="font-display text-[13px] font-semibold tracking-[-0.01em] text-fg">
                    {t("widget.nothingToday")}
                  </p>
                  <p className="mt-1 text-[11.5px] text-muted">
                    {t("widget.enjoyFreeTime")}
                  </p>
                </div>
              )}
            </WidgetSection>
          ) : null}

          {overdueTasks.length > 0 ? (
            <WidgetSection
              title={t("widget.overdue")}
              detail={taskCountLabel(overdueTasks.length)}
              className="pt-3"
            >
              {overdueTasks.map((task) => (
                <WidgetTaskRow key={task.id} task={task} overdue />
              ))}
            </WidgetSection>
          ) : null}

          {upcomingGroups.map((group) => (
            <WidgetSection
              key={group.date}
              title={dayLabel(group.date, widget.today, language).toUpperCase()}
              detail={`${shortDate(group.date, language)} · ${taskCountLabel(group.tasks.length)}`}
              className="pt-3"
            >
              {group.tasks.map((task) => (
                <WidgetTaskRow key={task.id} task={task} />
              ))}
            </WidgetSection>
          ))}

          {!widget.hasTodayPlans &&
          !widget.showUpcoming &&
          widget.overdueTasks.length === 0 &&
          !term ? (
            <p className="px-2 pt-4 text-center text-[10.5px] tracking-[0.01em] text-subtle">
              {t("widget.nothingUpcoming")}
            </p>
          ) : null}
        </main>

        <QuickAdd today={today} />
      </div>
    </div>
  );
}
