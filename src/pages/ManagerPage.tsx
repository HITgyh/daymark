import { useState } from "react";
import { listId, taskDefaults } from "@/lib/taskViews";
import { categoryDisplayName } from "@/lib/categories";
import { Plus } from "lucide-react";

import { AllTasksView } from "@/components/manager/AllTasksView";
import { CategoriesView } from "@/components/manager/CategoriesView";
import { ManagerSidebar } from "@/components/manager/ManagerSidebar";
import { SettingsView } from "@/components/manager/SettingsView";
import { TodayView } from "@/components/manager/TodayView";
import { UpcomingView } from "@/components/manager/UpcomingView";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { formatLongDate, todayISO } from "@/utils/dates";

const TITLE_KEYS = {
  completed: "allTasks.completed",
  unscheduled: "views.unscheduled",
  today: "manager.today",
  upcoming: "manager.upcoming",
  all: "manager.all",
  categories: "manager.categories",
  settings: "manager.settings",
} as const;

export default function ManagerPage() {
  const section = useAppStore((state) => state.managerSection);
  const openEditor = useAppStore((state) => state.openEditor);
  const { language, t } = useI18n();

  const [newList, setNewList] = useState(0);
  const navigate = useAppStore(state => state.setManagerSection);
  const list = listId(section);
  const category = useAppStore(state => state.categories.find(c => c.id === list));
  const title = category ? categoryDisplayName(category, language)
    : t(TITLE_KEYS[section as keyof typeof TITLE_KEYS] ?? "manager.all");
  let subtitle = "";
  switch (section) {
    case "today":
      subtitle = formatLongDate(todayISO(), language);
      break;
    case "upcoming":
      subtitle = t("manager.subtitle.upcoming");
      break;
    case "all":
      subtitle = t("manager.subtitle.all");
      break;
    case "categories":
      subtitle = t("manager.subtitle.categories");
      break;
    case "settings":
      subtitle = t("manager.subtitle.settings");
      break;
  }

  const showNewTask =
    section !== "categories" && section !== "settings" && section !== "completed";

  return (
    <div className="app-surface flex h-full w-full overflow-hidden text-fg">
      <ManagerSidebar onNewList={() => {
        navigate("categories");
        setNewList(value => value + 1);
      }} />

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[900px] px-8 py-7">
          <header className="mb-7 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.025em] text-fg">
                {title}
              </h1>
              <p className="mt-1.5 text-[12.5px] text-muted">{subtitle}</p>
            </div>
            {showNewTask ? (
              <Button
                variant="primary"
                onClick={() => openEditor(null, "", taskDefaults(section, todayISO()))}
                className="shrink-0"
              >
                <Plus size={15} />
                {t("manager.newTask")}
              </Button>
            ) : null}
          </header>

          {section === "today" ? <TodayView /> : null}
          {section === "upcoming" ? <UpcomingView /> : null}
          {(section === "all" || section === "completed" || section === "unscheduled" || list) && (
            <AllTasksView key={section} list={list} completed={section === "completed"}
              unscheduled={section === "unscheduled"} />
          )}
          {section === "categories" ? <CategoriesView key={newList} startCreating={newList > 0} onCreatedOrClosed={() => setNewList(0)} /> : null}
          {section === "settings" ? <SettingsView /> : null}
        </div>
      </main>
    </div>
  );
}
