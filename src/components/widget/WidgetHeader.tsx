import { useEffect, useRef, useState } from "react";
import {
  Check,
  LayoutDashboard,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Settings,
  X,
} from "lucide-react";

import { api } from "@/services/api";
import { useAppStore } from "@/stores/appStore";
import { shortDate, weekdayName } from "@/utils/dates";
import { isMacOS } from "@/lib/platform";
import { useI18n } from "@/lib/useI18n";
import { cn } from "@/lib/utils";

interface WidgetHeaderProps {
  today: string;
  searchOpen: boolean;
  search: string;
  onSearchOpenChange: (open: boolean) => void;
  onSearchChange: (value: string) => void;
}

function IconButton({
  label,
  onClick,
  children,
  active,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "icon-btn h-7 w-7",
        active && "bg-surface text-accent shadow-[var(--shadow-xs)]",
      )}
    >
      {children}
    </button>
  );
}

export function WidgetHeader({
  today,
  searchOpen,
  search,
  onSearchOpenChange,
  onSearchChange,
}: WidgetHeaderProps) {
  const settings = useAppStore((state) => state.settings);
  const saveSettings = useAppStore((state) => state.saveSettings);
  const requestQuickAdd = useAppStore((state) => state.requestQuickAdd);
  const { language, t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  return (
    <header className="shrink-0 px-3 pb-2 pt-3" data-tauri-drag-region>
      <div className="flex items-center justify-between gap-2">
        <div
          className="flex min-w-0 items-center gap-2.5 pl-0.5"
          data-tauri-drag-region
        >
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white"
            style={{
              background: "linear-gradient(145deg, #6583ff 0%, #3f5ade 100%)",
              boxShadow:
                "0 5px 14px -4px rgba(74,102,235,0.6), inset 0 1px 0 rgba(255,255,255,0.28)",
            }}
          >
            <Check size={16} strokeWidth={3.1} />
          </div>
          <div className="min-w-0" data-tauri-drag-region>
            <div
              className="truncate font-display text-[13.5px] font-semibold leading-tight tracking-[-0.01em] text-fg"
              data-tauri-drag-region
            >
              Daymark
            </div>
            <div
              className="mt-[3px] flex items-center gap-1.5 text-[10.5px] leading-none text-muted"
              data-tauri-drag-region
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent"
              />
              <span data-tauri-drag-region>{weekdayName(today, language)}</span>
              <span className="text-subtle">·</span>
              <span data-tauri-drag-region>{shortDate(today, language)}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 rounded-[10px] border border-line/70 bg-surface-muted/60 p-0.5">
          <IconButton
            label={t("header.searchTasks")}
            active={searchOpen}
            onClick={() => onSearchOpenChange(!searchOpen)}
          >
            <Search size={14} strokeWidth={2.1} />
          </IconButton>
          <IconButton
            label={t("header.openManagerSettings")}
            onClick={() => void api.showManager("settings")}
          >
            <Settings size={14} strokeWidth={2.1} />
          </IconButton>
          <div className="relative" ref={menuRef}>
            <IconButton
              label={t("header.moreActions")}
              active={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MoreHorizontal size={15} strokeWidth={2.1} />
            </IconButton>
            {menuOpen ? (
              <div className="menu-surface absolute right-0 top-full z-40 mt-1.5 w-48 rounded-[12px] p-1.5 animate-rise">
                <MenuItem
                  icon={<LayoutDashboard size={14} />}
                  label={t("header.openManager")}
                  onClick={() => {
                    setMenuOpen(false);
                    void api.showManager();
                  }}
                />
                <MenuItem
                  icon={<Plus size={14} />}
                  label={t("header.addTask")}
                  onClick={() => {
                    setMenuOpen(false);
                    requestQuickAdd();
                  }}
                />
                <MenuItem
                  icon={<Pin size={14} />}
                  label={t("header.alwaysOnTop")}
                  checked={settings.alwaysOnTop}
                  onClick={() => {
                    setMenuOpen(false);
                    void saveSettings({ alwaysOnTop: !settings.alwaysOnTop });
                  }}
                />
                <div className="my-1 h-px bg-line/70" />
                <MenuItem
                  icon={<X size={14} />}
                  label={
                    isMacOS()
                      ? t("header.hideToMenuBar")
                      : t("header.hideToTray")
                  }
                  onClick={() => {
                    setMenuOpen(false);
                    void api.hideWidget();
                  }}
                />
              </div>
            ) : null}
          </div>
          <IconButton
            label={t("header.hideWidget")}
            onClick={() => void api.hideWidget()}
          >
            <X size={14} strokeWidth={2.1} />
          </IconButton>
        </div>
      </div>

      {searchOpen ? (
        <div className="mt-2.5 flex items-center gap-2 rounded-[10px] border border-line bg-surface-muted/70 px-2.5 transition-all focus-within:border-accent/60 focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/15">
          <Search size={13} className="shrink-0 text-subtle" />
          <input
            autoFocus
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                onSearchChange("");
                onSearchOpenChange(false);
              }
            }}
            placeholder={t("header.searchPlaceholder")}
            className="h-9 min-w-0 flex-1 bg-transparent text-[12.5px] text-fg outline-none placeholder:text-subtle"
          />
          {search ? (
            <button
              type="button"
              aria-label={t("header.clearSearch")}
              onClick={() => onSearchChange("")}
              className="rounded-[6px] p-1 text-subtle transition-colors hover:bg-line/60 hover:text-fg"
            >
              <X size={12} />
            </button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  checked,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  checked?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-left text-[12.5px] text-fg transition-colors hover:bg-surface-muted"
    >
      <span className="text-muted">{icon}</span>
      <span className="flex-1">{label}</span>
      {checked === undefined ? null : checked ? (
        <Check size={13} className="text-accent" />
      ) : (
        <span className="h-[13px] w-[13px]" />
      )}
    </button>
  );
}
