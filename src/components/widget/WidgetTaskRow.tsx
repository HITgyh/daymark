import { useState, type CSSProperties } from "react";
import { Check, Clock, Pencil, Trash2 } from "lucide-react";

import { CategoryDot } from "@/components/common/CategoryDot";
import { PriorityBadge } from "@/components/common/PriorityBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { formatTime, overdueDays, shortDate } from "@/utils/dates";
import { cn } from "@/lib/utils";
import type { Task } from "@/types";

interface WidgetTaskRowProps {
  task: Task;
  overdue?: boolean;
  showDate?: boolean;
}

export function WidgetTaskRow({ task, overdue, showDate }: WidgetTaskRowProps) {
  const categories = useAppStore((state) => state.categories);
  const toggleTask = useAppStore((state) => state.toggleTask);
  const deleteTask = useAppStore((state) => state.deleteTask);
  const openEditor = useAppStore((state) => state.openEditor);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { language, t } = useI18n();

  const category = categories.find((item) => item.id === task.categoryId);
  const completed = task.status === "completed";
  const daysLate = overdue && task.dueDate ? overdueDays(task.dueDate) : 0;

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
          "group flex w-full items-start gap-2.5 rounded-[11px] px-2 py-2 text-left transition-colors duration-150",
          "hover:bg-surface-muted/80 focus-visible:bg-surface-muted/80 focus-visible:outline-none",
        )}
      >
        <button
          type="button"
          aria-label={
            completed ? t("task.markIncomplete") : t("task.complete")
          }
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
              "truncate text-[13px] leading-[1.4] tracking-[-0.005em]",
              completed
                ? "text-subtle line-through decoration-subtle/60"
                : "font-medium text-fg",
            )}
          >
            {task.title}
          </div>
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
            <PriorityBadge priority={task.priority} showLabel={false} />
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
                {t("task.due", { date: task.dueDate ? shortDate(task.dueDate, language) : t("date.noDate") })}
                {daysLate > 0
                  ? ` · ${t("task.overdueDays", { days: daysLate })}`
                  : ""}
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
            className="icon-btn h-6 w-6"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            aria-label={t("task.delete")}
            title={t("common.delete")}
            onClick={(event) => {
              event.stopPropagation();
              setConfirmOpen(true);
            }}
            className="icon-btn h-6 w-6 hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 size={12} />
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
