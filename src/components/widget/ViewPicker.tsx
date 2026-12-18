import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, CalendarOff, CalendarRange, Check, ChevronDown, Inbox, ListTodo } from "lucide-react";
import { CategoryDot } from "@/components/common/CategoryDot";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { cn } from "@/lib/utils";
import type { CategoryView, TaskView } from "@/types";

interface Props {
  view: TaskView;
  categories: CategoryView[];
  onChange: (view: TaskView) => void;
}

export function ViewPicker({ view, categories, onChange }: Props) {
  const { language, t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const [active, setActive] = useState<TaskView | null>(null);
  const inbox = categories.find(c => c.id === "cat-inbox");
  const workspace = [
    { value: "today", label: t("manager.today"), icon: <CalendarDays size={15} /> },
    { value: "upcoming", label: t("manager.upcoming"), icon: <CalendarRange size={15} /> },
    { value: "list:cat-inbox", label: inbox ? categoryDisplayName(inbox, language) : t("category.builtin.inbox"), icon: <Inbox size={15} /> },
    { value: "unscheduled", label: t("views.unscheduled"), icon: <CalendarOff size={15} /> },
    { value: "all", label: t("manager.all"), icon: <ListTodo size={15} /> },
  ] as const;
  const lists = categories.filter(c => c.id !== "cat-inbox").map(c => ({
    value: `list:${c.id}` as const,
    label: categoryDisplayName(c, language),
    icon: <CategoryDot color={c.color} />,
  }));
  const options = [...workspace, ...lists];
  const selected = options.find(item => item.value === view) ?? workspace[0];
  const index = options.findIndex(item => item.value === active);
  const open = index >= 0;

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  useEffect(() => {
    menu.current?.querySelectorAll('[role="option"]')[index]?.scrollIntoView?.({ block: "nearest" });
  }, [index]);

  function choose(value: TaskView) {
    setActive(null);
    if (value !== view) onChange(value);
  }

  function onKeyDown(event: KeyboardEvent) {
    switch (event.key) {
      case "Escape":
        if (!open) return;
        setActive(null);
        break;
      case "Enter":
      case " ":
        if (open) choose(options[index].value);
        else setActive(view);
        break;
      case "ArrowDown":
      case "ArrowUp": {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive(open ? options[(index + step + options.length) % options.length].value : view);
        break;
      }
      case "Home":
      case "End":
        setActive(options[event.key === "Home" ? 0 : options.length - 1].value);
        break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div ref={root} className="shrink-0 px-3 pb-1">
      <button type="button" role="combobox" aria-label={t("views.switch") + " · " + selected.label}
        aria-expanded={open} aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + index : undefined}
        onClick={() => setActive(open ? null : view)} onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        className="flex h-9 w-full items-center gap-2 rounded-[10px] border border-line bg-surface-muted/60 px-2.5 text-[13px] font-semibold text-fg transition-colors hover:bg-surface-muted focus-visible:outline-accent aria-expanded:border-accent/50">
        <span className="flex w-4 justify-center text-accent">{selected.icon}</span>
        <span className="flex-1 truncate text-left">{selected.label}</span>
        <ChevronDown size={15} className={cn("text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id={id} ref={menu} role="listbox" aria-label={t("views.switch")}
          onMouseDown={event => event.preventDefault()}
          className="menu-surface absolute inset-x-3 top-[42px] z-30 max-h-[calc(100%-50px)] overflow-y-auto overscroll-contain rounded-[12px] p-1.5 animate-rise">
          {[workspace, lists].map((group, g) => group.length > 0 && (
            <div key={g} role="group" aria-label={t(g ? "views.lists" : "sidebar.workspace")}
              className={g ? "mt-1 border-t border-line/70 pt-1" : ""}>
              <div className="px-2 py-1 text-[10.5px] font-medium tracking-wide text-subtle">
                {t(g ? "views.lists" : "sidebar.workspace")}
              </div>
              {group.map(({ value, label, icon }, i) => (
                <div role="option" id={id + (g ? workspace.length + i : i)} key={value}
                  aria-selected={value === view} onClick={() => choose(value)}
                  className={cn("flex h-8 cursor-pointer items-center gap-2 rounded-[8px] px-2 text-[12.5px] transition-colors",
                    value === view ? "bg-accent-soft font-medium text-accent" : "text-fg hover:bg-surface-muted",
                    value === active && value !== view && "bg-surface-muted ring-1 ring-inset ring-accent/40")}>
                  <span className={cn("flex w-4 shrink-0 justify-center", value !== view && "text-muted")}>{icon}</span>
                  <span className="flex-1 truncate">{label}</span>
                  {value === view && <Check size={14} strokeWidth={2.4} />}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
