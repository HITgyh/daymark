import { useState, type CSSProperties } from "react";
import { CalendarDays, Check, Clock, Pencil, Repeat, Trash2 } from "lucide-react";

import { CategoryDot } from "@/components/common/CategoryDot";
import { PriorityBadge } from "@/components/common/PriorityBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { formatTime, overdueDays, shortDate, todayISO } from "@/utils/dates";
import { cn } from "@/lib/utils";
import type { Task } from "@/types";

interface TaskLineProps {
  task: Task;
}

export function TaskLine({ task }: TaskLineProps) {
  const categories = useAppStore((state) => state.categories);
  const toggleTask = useAppStore((state) => state.toggleTask);
  const deleteTask = useAppStore((state) => state.deleteTask);
  const openEditor = useAppStore((state) => state.openEditor);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { language, t } = useI18n();

  const category = categories.find((item) => item.id === task.categoryId);
  const completed = task.status === "completed";
  const today = todayISO();
  const dateLabel = !task.dueDate ? t("date.noDate")
    : task.dueDate.slice(0, 4) === today.slice(0, 4) ? shortDate(task.dueDate, language) : task.dueDate;
  const isOverdue = task.dueDate !== null && task.dueDate < today && !completed;
  const daysLate = isOverdue && task.dueDate ? overdueDays(task.dueDate, today) : 0;

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => openEditor(task)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openEditor(task);
          }
        }}
        className={cn(
          "group flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors duration-150",
          "hover:bg-surface-muted/60 focus-visible:bg-surface-muted/60 focus-visible:outline-none",
        )}
      >
        <button
          type="button"
          aria-label={completed ? t("task.markIncomplete") : t("task.complete")}
          aria-checked={completed}
          role="checkbox"
          data-checked={completed}
          onClick={(event) => {
            event.stopPropagation();
            void toggleTask(task, !completed);
          }}
          className="task-check mt-[1px]"
        >
          {completed ? (
            <Check size={11} strokeWidth={3.2} className="animate-pop" />
          ) : null}
        </button>

        <div className="min-w-0 flex-1">
          <div
            className={cn(
              "truncate text-[13.5px] leading-snug tracking-[-0.005em]",
              completed
                ? "text-subtle line-through decoration-subtle/60"
                : "font-medium text-fg",
            )}
          >
            {task.title}
          </div>
          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-none text-muted">
            {category ? (
              <span
                className="category-pill"
                style={{ "--cat-color": category.color } as CSSProperties}
              >
                <CategoryDot color={category.color} size={5} />
                <span className="max-w-[160px] truncate">
                  {categoryDisplayName(category, language)}
                </span>
              </span>
            ) : null}
            <PriorityBadge priority={task.priority} />
            {isOverdue ? (
              <span className="overdue-pill">
                <CalendarDays size={10} strokeWidth={2.2} />
                {t("task.due", {
                  date: dateLabel,
                })}
                {daysLate > 0
                  ? ` · ${t("task.overdueDays", { days: daysLate })}`
                  : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <CalendarDays size={11} strokeWidth={2} />
                {dateLabel}
              </span>
            )}
            {task.dueTime ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock size={11} strokeWidth={2} />
                {formatTime(task.dueTime)}
              </span>
            ) : null}
            {task.recurrenceSeriesId ? (
              <span
                title={t("task.repeating")}
                className="inline-flex items-center text-muted"
              >
                <Repeat size={11} strokeWidth={2} />
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            aria-label={t("task.edit")}
            title={t("common.edit")}
            onClick={(event) => {
              event.stopPropagation();
              openEditor(task);
            }}
            className="icon-btn h-7 w-7"
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            aria-label={t("task.delete")}
            title={t("common.delete")}
            onClick={(event) => {
              event.stopPropagation();
              setConfirmOpen(true);
            }}
            className="icon-btn h-7 w-7 hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={t("task.deleteTitle")}
        description={t("task.deleteDescription")}
        confirmLabel={t("common.delete")}
        danger
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          void deleteTask(task.id).then(() => setConfirmOpen(false));
        }}
      >
        <p className="text-[13px] text-muted">
          {t("task.willBeRemoved", { title: task.title })}
        </p>
      </ConfirmDialog>
    </>
  );
}
