import { useEffect, useMemo, useState } from "react";
import { Search, SearchX } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { TaskLine } from "@/components/manager/TaskLine";
import { Input, Select } from "@/components/ui/Input";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/types";

type StatusFilter = "" | TaskStatus;

export function AllTasksView({ list, unscheduled, completed }: { list?: string; unscheduled?: boolean; completed?: boolean }) {
  const tasks = useAppStore((state) => state.tasks);
  const tasksLoading = useAppStore((state) => state.tasksLoading);
  const categories = useAppStore((state) => state.categories);
  const loadTasks = useAppStore((state) => state.loadTasks);
  const { language, t } = useI18n();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<StatusFilter>(completed ? "completed" : list || unscheduled ? "pending" : "");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!search) {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void loadTasks({
      search: debouncedSearch.trim() || null,
      categoryId: list ?? (categoryId || null),
      unscheduled,
      status: status || null,
      includeCompleted: true,
      orderByDue: true,
    }).then(() => setInitialized(true));
  }, [debouncedSearch, categoryId, status, loadTasks, list, unscheduled]);

  const visibleTasks = useMemo(
    () =>
      status === "pending"
        ? tasks.filter((task) => task.status !== "completed")
        : tasks,
    [status, tasks],
  );

  return (
    <div>
      <div className="card-surface mb-4 flex flex-wrap items-center gap-2 rounded-[14px] p-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("allTasks.searchPlaceholder")}
            aria-label={t("allTasks.searchPlaceholder")}
            className="border-transparent bg-surface-muted/70 pl-8 shadow-none hover:border-line focus:border-accent/60 focus:bg-surface"
          />
        </div>
        {!list && <Select
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          aria-label={t("allTasks.filterCategory")}
          className="w-[170px] border-transparent bg-surface-muted/70 shadow-none hover:border-line focus:border-accent/60 focus:bg-surface"
        >
          <option value="">{t("allTasks.allCategories")}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {categoryDisplayName(category, language)}
            </option>
          ))}
        </Select>}
        {!completed && <Select
          value={status}
          onChange={(event) => setStatus(event.target.value as StatusFilter)}
          aria-label={t("allTasks.filterStatus")}
          className="w-[140px] border-transparent bg-surface-muted/70 shadow-none hover:border-line focus:border-accent/60 focus:bg-surface"
        >
          <option value="">{t("allTasks.allStatuses")}</option>
          <option value="pending">{t("allTasks.pending")}</option>
          <option value="completed">{t("allTasks.completed")}</option>
        </Select>}
      </div>

      {!initialized ? (
        <div className="card-surface flex items-center justify-center rounded-[16px] py-14">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
        </div>
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={<SearchX size={18} />}
          title={t("allTasks.noMatchTitle")}
          description={t("allTasks.noMatchDescription")}
        />
      ) : (
        <>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <span className="count-pill">
              {visibleTasks.length === 1
                ? t("widget.taskCount.one", { count: visibleTasks.length })
                : t("widget.taskCount.other", { count: visibleTasks.length })}
            </span>
            <span className="text-[11px] text-subtle">
              {t("allTasks.clickToEdit")}
            </span>
          </div>
          <div
            className={cn(
              "card-surface divide-y divide-line/60 overflow-hidden rounded-[16px] transition-opacity duration-150",
              tasksLoading && "opacity-60",
            )}
          >
            {visibleTasks.map((task) => (
              <TaskLine key={task.id} task={task} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
