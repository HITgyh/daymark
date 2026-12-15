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

  let subtitle: string;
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
    section === "today" || section === "upcoming" || section === "all";

  return (
    <div className="app-surface flex h-full w-full overflow-hidden text-fg">
      <ManagerSidebar />

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[900px] px-8 py-7">
          <header className="mb-7 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.025em] text-fg">
                {t(TITLE_KEYS[section])}
              </h1>
              <p className="mt-1.5 text-[12.5px] text-muted">{subtitle}</p>
            </div>
            {showNewTask ? (
              <Button
                variant="primary"
                onClick={() => openEditor(null)}
                className="shrink-0"
              >
                <Plus size={15} />
                {t("manager.newTask")}
              </Button>
            ) : null}
          </header>

          {section === "today" ? <TodayView /> : null}
          {section === "upcoming" ? <UpcomingView /> : null}
          {section === "all" ? <AllTasksView /> : null}
          {section === "categories" ? <CategoriesView /> : null}
          {section === "settings" ? <SettingsView /> : null}
        </div>
      </main>
    </div>
  );
}
