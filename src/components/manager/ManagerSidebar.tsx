import {
  Inbox, CalendarOff, CircleCheck, Plus,
  CalendarDays,
  CalendarRange,
  Check,
  ListTodo,
  PanelRightOpen,
  Settings,
  type LucideIcon,
} from "lucide-react";

import { categoryDisplayName } from "@/lib/categories";
import { api } from "@/services/api";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";
import type { ManagerSection } from "@/types";

const NAV_ITEMS: Array<{
  id: ManagerSection;
  labelKey:
    | "views.unscheduled"
    | "allTasks.completed"
    | "category.builtin.inbox"
    | "manager.today"
    | "manager.upcoming"
    | "manager.all"
    | "manager.categories"
    | "manager.settings";
  icon: LucideIcon;
}> = [
  { id: "list:cat-inbox", labelKey: "category.builtin.inbox", icon: Inbox },
  { id: "today", labelKey: "manager.today", icon: CalendarDays },
  { id: "upcoming", labelKey: "manager.upcoming", icon: CalendarRange },
  { id: "unscheduled", labelKey: "views.unscheduled", icon: CalendarOff },
  { id: "all", labelKey: "manager.all", icon: ListTodo },
  { id: "completed", labelKey: "allTasks.completed", icon: CircleCheck },
];

export function ManagerSidebar({ onNewList }: { onNewList: () => void }) {
  const section = useAppStore((state) => state.managerSection);
  const setManagerSection = useAppStore((state) => state.setManagerSection);
  const categories = useAppStore((state) => state.categories);
  const inbox = categories.find(c => c.id === "cat-inbox");
  const todayPending = useAppStore(state => state.widget
    ? state.widget.todayTotal - state.widget.todayCompleted : 0);
  const { language, t } = useI18n();

  const handleOpenWidget = () => {
    void api.showWidget().catch((error) => {
      console.error("daymark: could not show widget", error);
    });
  };

  return (
    <aside className="flex h-full w-[228px] shrink-0 flex-col border-r border-line/70 bg-surface/85 px-3 py-4">
      <div className="flex items-center gap-2.5 px-2 pb-2 pt-1">
        <div
          className="flex h-[30px] w-[30px] items-center justify-center rounded-[10px] text-white"
          style={{
            background: "linear-gradient(145deg, #6583ff 0%, #3f5ade 100%)",
            boxShadow:
              "0 5px 14px -4px rgba(74,102,235,0.6), inset 0 1px 0 rgba(255,255,255,0.28)",
          }}
        >
          <Check size={15} strokeWidth={3.1} />
        </div>
        <span className="font-display text-[15px] font-semibold tracking-[-0.02em] text-fg">
          Daymark
        </span>
      </div>

      <div className="mt-4 px-2.5 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-subtle">
        {t("sidebar.workspace")}
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const count = item.id === "today" ? todayPending
            : item.id === "list:cat-inbox" ? inbox?.pendingCount : 0;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setManagerSection(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] font-medium transition-all duration-150",
                "outline-none focus-visible:ring-2 focus-visible:ring-accent/45",
                active
                  ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_12%,transparent)]"
                  : "text-muted hover:bg-surface-muted hover:text-fg",
              )}
            >
              <Icon size={15} strokeWidth={2} />
              <span className="truncate">{item.id === "list:cat-inbox" && inbox
                ? categoryDisplayName(inbox, language) : t(item.labelKey)}</span>
              {!!count && <span aria-hidden className="ml-auto text-xs tabular-nums">{count}</span>}
            </button>
          );
        })}
        <div className="mt-4 flex items-center justify-between border-t border-line/60 px-2.5 pt-3 text-xs text-muted">
          {t("views.lists")}
          <button className="icon-btn h-7 w-7" title={t("categoriesView.new")}
            aria-label={t("categoriesView.new")} onClick={onNewList}>
            <Plus size={15} />
          </button>
        </div>
        {categories.filter(c => c.id !== "cat-inbox").map(c => (
          <button key={c.id} type="button"
            aria-current={section === "list:" + c.id ? "page" : undefined}
            onClick={() => setManagerSection(`list:${c.id}`)}
            className="flex h-9 shrink-0 items-center gap-3 rounded-[10px] px-3 text-[13px] text-muted hover:bg-surface-muted aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
            <span className="truncate">{categoryDisplayName(c, language)}</span>
            {c.pendingCount > 0 && <span aria-hidden className="ml-auto text-xs tabular-nums">{c.pendingCount}</span>}
          </button>
        ))}
        <button onClick={() => setManagerSection("categories")}
          aria-current={section === "categories" ? "page" : undefined}
          className="rounded-lg px-3 py-2 text-left text-xs text-muted hover:text-accent aria-[current=page]:text-accent">
          {t("manager.categories")}
        </button>
      </nav>

      <div className="mt-3 border-t border-line/60 pt-3">
        <button className="mb-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-surface-muted aria-[current=page]:text-accent"
          aria-current={section === "settings" ? "page" : undefined}
          onClick={() => setManagerSection("settings")}>
          <Settings size={15} /> {t("manager.settings")}
        </button>
        <button
          type="button"
          onClick={handleOpenWidget}
          className="group flex w-full items-center gap-2 rounded-[10px] border border-line/70 bg-surface-muted/40 px-2.5 py-2 text-[12.5px] font-medium text-muted transition-all duration-150 hover:border-line-strong hover:bg-surface hover:text-fg hover:shadow-[var(--shadow-xs)]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-surface text-muted shadow-[var(--shadow-xs)] transition-colors group-hover:text-accent">
            <PanelRightOpen size={13} />
          </span>
          {t("sidebar.openWidget")}
        </button>

      </div>
    </aside>
  );
}
