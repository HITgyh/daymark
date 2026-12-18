import { useEffect, useRef, useState } from "react";
import { CornerDownLeft, Plus, SlidersHorizontal } from "lucide-react";

import { useAppStore } from "@/stores/appStore";
import { useI18n } from "@/lib/useI18n";
import type { TaskView } from "@/types";
import { taskDefaults } from "@/lib/taskViews";

export function QuickAdd({ today, view }: { today: string; view: TaskView }) {
  const defaults = taskDefaults(view, today);
  const { t } = useI18n();
  const quickAddNonce = useAppStore((state) => state.quickAddNonce);
  const openEditor = useAppStore((state) => state.openEditor);
  const createTask = useAppStore((state) => state.createTask);
  const preferredCategory = useAppStore(
    (state) => state.settings.defaultCategoryId,
  );
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (quickAddNonce > 0) {
      inputRef.current?.focus();
    }
  }, [quickAddNonce]);

  const submit = async () => {
    const title = value.trim();
    if (!title || busy) return;
    setBusy(true);
    const created = await createTask({
      title,
      dueDate: defaults.dueDate,
      categoryId: defaults.categoryId ?? preferredCategory,
      priority: "medium",
    });
    setBusy(false);
    if (created) setValue("");
  };

  return (
    <div className="shrink-0 border-t border-line/60 px-2.5 py-2.5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="flex items-center gap-2 rounded-[12px] border border-line/80 bg-surface-muted/70 px-2.5 transition-all duration-150 focus-within:border-accent/50 focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/15"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Plus size={12} strokeWidth={2.6} />
        </span>
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={view === "today" ? t("quickAdd.placeholder") : view === "upcoming" ? t("date.tomorrow") + " · " + t("manager.newTask") : t("date.noDate") + " · " + t("manager.newTask")}
          aria-label={t("quickAdd.label")}
          className="h-10 min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle"
        />
        {value.trim() ? (
          <>
            <button
              type="button"
              title={t("quickAdd.addDetails")}
              aria-label={t("quickAdd.addDetails")}
              onClick={() => openEditor(null, value.trim(), defaults)}
              className="icon-btn h-7 w-7"
            >
              <SlidersHorizontal size={13} />
            </button>
            <button
              type="submit"
              title={t("quickAdd.addTask")}
              aria-label={t("quickAdd.addTask")}
              disabled={busy}
              className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-accent-solid text-white shadow-[0_2px_7px_-1px_rgba(74,102,235,0.55)] transition-all duration-150 hover:bg-accent-solid-hover active:scale-95 disabled:opacity-50"
            >
              <CornerDownLeft size={13} />
            </button>
          </>
        ) : null}
      </form>
    </div>
  );
}
