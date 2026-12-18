import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  CalendarDays,
  Check,
  Clock,
  PanelRightOpen,
  Power,
  Settings,
} from "lucide-react";

import { CategoryDot } from "@/components/common/CategoryDot";
import { Button } from "@/components/ui/Button";
import { useWidgetView } from "@/hooks/useWidgetView";
import { listId } from "@/lib/taskViews";
import { api } from "@/services/api";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import {
  dayLabel,
  formatTime,
  overdueDays,
  shortDate,
  todayISO,
  weekdayName,
} from "@/utils/dates";
import { cn, isTauri } from "@/lib/utils";
import type { CategoryView, Language, Task } from "@/types";

/** Outer transparent padding (8px top + 8px bottom) and the card border. */
const OUTER_CHROME_HEIGHT = 18;

function PanelRow({
  task,
  category,
  overdue,
  showDate,
  language,
}: {
  task: Task;
  category: CategoryView | undefined;
  overdue?: boolean;
  showDate?: boolean;
  language: Language;
}) {
  const { t } = useI18n();
  const completed = task.status === "completed";
  const today = useAppStore(state => state.widget?.today);
  const daysLate = overdue && task.dueDate ? overdueDays(task.dueDate, today) : 0;
  const hasMeta = Boolean(category || task.dueTime || overdue || showDate);

  return (
    <div className="flex items-start gap-2.5 rounded-[10px] px-2 py-1.5">
      <span
        aria-hidden="true"
        className={cn(
          "mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px]",
          completed
            ? "border-transparent bg-accent-solid text-white"
            : "border-line-strong bg-surface",
        )}
      >
        {completed ? <Check size={11} strokeWidth={3.2} /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "truncate text-[13px] leading-[1.4] tracking-[-0.005em]",
            completed
              ? "text-subtle line-through decoration-subtle/60"
              : "font-medium text-fg",
          )}
        >
          {task.title}
        </div>
        {hasMeta ? (
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] leading-none text-muted">
            {category ? (
              <span
                className="category-pill"
                style={{ "--cat-color": category.color } as CSSProperties}
              >
                <CategoryDot color={category.color} size={5} />
                <span className="narrow-hide truncate">
                  {categoryDisplayName(category, language)}
                </span>
              </span>
            ) : null}
            {showDate && !overdue && (
              <span>{task.dueDate ?? t("date.noDate")}</span>
            )}
            {task.dueTime ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock size={10} strokeWidth={2.2} />
                {formatTime(task.dueTime)}
              </span>
            ) : null}
            {overdue ? (
              <span className="overdue-pill">
                {t("task.due", {
                  date: task.dueDate ? shortDate(task.dueDate, language) : t("date.noDate"),
                })}
                {daysLate > 0
                  ? ` · ${t("task.overdueDays", { days: daysLate })}`
                  : ""}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function PanelSection({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <section className="pt-2 first:pt-0.5">
      <div className="flex items-center justify-between gap-2 px-2 pb-0.5">
        <span className="eyebrow min-w-0 truncate">{title}</span>
        {detail ? (
          <span className="shrink-0 text-[10px] text-subtle">{detail}</span>
        ) : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export default function PanelPage() {
  const bootstrap = useAppStore((state) => state.bootstrap);
  const ready = useAppStore((state) => state.ready);
  const bootError = useAppStore((state) => state.bootError);
  const widget = useAppStore((state) => state.widget);
  const categories = useAppStore((state) => state.categories);
  const { language, t } = useI18n();

  const today = widget?.today ?? todayISO();
  const { view, tasks, loading } = useWidgetView(categories, today);
  const list = categories.find(category => category.id === listId(view));
  const viewTitle = list ? categoryDisplayName(list, language)
    : view === "upcoming" ? t("manager.upcoming")
    : view === "unscheduled" ? t("views.unscheduled")
    : t("manager.all");

  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isTauri()) {
        void getCurrentWindow().hide();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Ask the native side to hug the panel's natural content height (clamped
  // in Rust), so short lists do not leave a large empty popup.
  useLayoutEffect(() => {
    const measure = () => {
      const height = Math.ceil(
        (headerRef.current?.offsetHeight ?? 0) +
          (contentRef.current?.offsetHeight ?? 0) +
          (footerRef.current?.offsetHeight ?? 0) +
          OUTER_CHROME_HEIGHT,
      );
      if (height === lastHeight.current) return;
      lastHeight.current = height;
      if (isTauri()) {
        void api.resizePanel(height).catch(() => {});
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const ref of [headerRef, contentRef, footerRef]) {
      if (ref.current) observer.observe(ref.current);
    }
    return () => observer.disconnect();
  }, [ready, widget, categories, bootError, language, view, tasks, loading]);

  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );
  const todayTasks = widget?.todayTasks ?? [];
  const overdueTasks = widget?.overdueTasks ?? [];
  const upcomingGroups = (widget?.upcomingGroups ?? []).filter(
    (group) => group.tasks.length > 0,
  );
  const completed = todayTasks.filter(task => task.status === "completed");
  const pending = todayTasks.filter(task => task.status === "pending");
  const renderRow = (task: Task) => (
    <PanelRow key={task.id} task={task} category={categoriesById.get(task.categoryId)} language={language} />
  );
  const taskCountLabel = (count: number) =>
    t(count === 1 ? "widget.taskCount.one" : "widget.taskCount.other", {
      count,
    });

  return (
    <div className="h-full w-full p-2">
      <div className="panel-surface flex h-full w-full flex-col overflow-hidden rounded-[16px]">
        <div ref={headerRef} className="shrink-0 px-3 pb-1.5 pt-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2">
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] text-white"
                style={{
                  background: "linear-gradient(145deg, #6583ff 0%, #3f5ade 100%)",
                  boxShadow:
                    "0 4px 10px -4px rgba(74,102,235,0.6), inset 0 1px 0 rgba(255,255,255,0.28)",
                }}
              >
                <Check size={14} strokeWidth={3.1} />
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-[13px] font-semibold leading-tight tracking-[-0.01em] text-fg">
                  Daymark
                </div>
                <div className="mt-[3px] flex items-center gap-1.5 text-[10px] leading-none text-muted">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-accent"
                  />
                  <span>{weekdayName(today, language)}</span>
                  <span className="text-subtle">·</span>
                  <span>{shortDate(today, language)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2">
          <div key={view} ref={contentRef} className="pb-1.5">
            {bootError ? (
              <div className="px-2 py-3 text-[12px] leading-relaxed text-muted">
                <p className="font-medium text-fg">{t("panel.loadError")}</p>
                <p className="mt-1 break-words">{bootError}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-2 text-[12px] font-medium text-accent"
                >
                  {t("common.tryAgain")}
                </button>
              </div>
            ) : !ready || !widget || (view !== "today" && loading) ? (
              <div className="flex h-20 items-center justify-center">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
              </div>
            ) : view !== "today" ? (
              <PanelSection title={viewTitle} detail={taskCountLabel(tasks.length)}>
                {tasks.length ? tasks.map(task => (
                  <PanelRow
                    key={task.id}
                    task={task}
                    category={categoriesById.get(task.categoryId)}
                    language={language}
                    overdue={!!task.dueDate && task.dueDate < today}
                    showDate
                  />
                )) : (
                  <p className="px-2 py-2 text-xs text-muted">{t("views.empty")}</p>
                )}
              </PanelSection>
            ) : (
              <>
                <PanelSection
                  title={t("widget.today")}
                  detail={
                    widget.todayTotal > 0
                      ? t("widget.completedProgress", {
                          done: widget.todayCompleted,
                          total: widget.todayTotal,
                        })
                      : undefined
                  }
                >
                  {pending.map(renderRow)}
                  {completed.length > 0 && (
                    <details>
                      <summary className="cursor-pointer px-2 py-1 text-xs text-muted">
                        {t("allTasks.completed")} · {completed.length}
                      </summary>
                      {completed.map(renderRow)}
                    </details>
                  )}
                  {!todayTasks.length && (
                    <p className="px-2 py-2 text-[12px] leading-relaxed text-muted">
                      {t("widget.nothingToday")}
                    </p>
                  )}
                </PanelSection>

                {overdueTasks.length > 0 ? (
                  <PanelSection
                    title={t("widget.overdue")}
                    detail={taskCountLabel(overdueTasks.length)}
                  >
                    {overdueTasks.map((task) => (
                      <PanelRow
                        key={task.id}
                        task={task}
                        category={categoriesById.get(task.categoryId)}
                        overdue
                        language={language}
                      />
                    ))}
                  </PanelSection>
                ) : null}

                {upcomingGroups.map((group) => (
                  <PanelSection
                    key={group.date}
                    title={group.date.slice(0, 4) === today.slice(0, 4)
                      ? dayLabel(group.date, today, language).toUpperCase()
                      : group.date}
                    detail={taskCountLabel(group.tasks.length)}
                  >
                    {group.tasks.map(renderRow)}
                  </PanelSection>
                ))}

                {!pending.length && !upcomingGroups.length ? (
                  <p className="px-2 pb-1 pt-2 text-center text-[10.5px] tracking-[0.01em] text-subtle">
                    {t("widget.nothingUpcoming")}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>

        <div ref={footerRef} className="shrink-0 border-t border-line/60 p-2">
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => void api.showWidget()}
            >
              <PanelRightOpen size={13} />
              {t("panel.openWidget")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => void api.showManager("today")}
            >
              <CalendarDays size={13} />
              {t("panel.openToday")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => void api.showManager("settings")}
            >
              <Settings size={13} />
              {t("panel.settings")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-muted hover:bg-danger-soft hover:text-danger"
              onClick={() => void api.quitApp()}
            >
              <Power size={13} />
              {t("panel.quit")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
