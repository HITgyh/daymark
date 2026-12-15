import { Plus } from "lucide-react";

import { AllTasksView } from "@/components/manager/AllTasksView";
import { CategoriesView } from "@/components/manager/CategoriesView";
import { ManagerSidebar } from "@/components/manager/ManagerSidebar";
import { SettingsView } from "@/components/manager/SettingsView";
import { TodayView } from "@/components/manager/TodayView";
import { UpcomingView } from "@/components/manager/UpcomingView";
import { Button } from "@/components/ui/Button";
import { useAppStore } from "@/stores/appStore";
import { formatLongDate, todayISO } from "@/utils/dates";
import type { ManagerSection } from "@/types";

const TITLES: Record<ManagerSection, string> = {
  today: "Today",
  upcoming: "Upcoming",
  all: "All Tasks",
  categories: "Categories",
  settings: "Settings",
};

export default function ManagerPage() {
  const section = useAppStore((state) => state.managerSection);
  const openEditor = useAppStore((state) => state.openEditor);

  let subtitle: string;
  switch (section) {
    case "today":
      subtitle = formatLongDate(todayISO());
      break;
    case "upcoming":
      subtitle = "Tasks due in the next 30 days";
      break;
    case "all":
      subtitle = "Every task in one place";
      break;
    case "categories":
      subtitle = "Organize tasks by area of focus";
      break;
    case "settings":
      subtitle = "Preferences and data for Daymark";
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
                {TITLES[section]}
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
                New task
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
