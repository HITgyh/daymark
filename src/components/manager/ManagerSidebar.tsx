import {
  CalendarDays,
  CalendarRange,
  Check,
  ListTodo,
  PanelRightOpen,
  Settings,
  Tags,
  type LucideIcon,
} from "lucide-react";

import { api } from "@/services/api";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";
import type { ManagerSection } from "@/types";

const NAV_ITEMS: Array<{
  id: ManagerSection;
  labelKey:
    | "manager.today"
    | "manager.upcoming"
    | "manager.all"
    | "manager.categories"
    | "manager.settings";
  icon: LucideIcon;
}> = [
  { id: "today", labelKey: "manager.today", icon: CalendarDays },
  { id: "upcoming", labelKey: "manager.upcoming", icon: CalendarRange },
  { id: "all", labelKey: "manager.all", icon: ListTodo },
  { id: "categories", labelKey: "manager.categories", icon: Tags },
  { id: "settings", labelKey: "manager.settings", icon: Settings },
];

export function ManagerSidebar() {
  const section = useAppStore((state) => state.managerSection);
  const setManagerSection = useAppStore((state) => state.setManagerSection);
  const { t } = useI18n();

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
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setManagerSection(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] font-medium transition-all duration-150",
                "outline-none focus-visible:ring-2 focus-visible:ring-accent/45",
                active
                  ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_12%,transparent)]"
                  : "text-muted hover:bg-surface-muted hover:text-fg",
              )}
            >
              <Icon size={15} strokeWidth={2} />
              <span className="truncate">{t(item.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-3 border-t border-line/60 pt-3">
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
        <p className="px-2.5 pt-2.5 text-[10.5px] text-subtle">
          Daymark 0.1.1
        </p>
      </div>
    </aside>
  );
}
