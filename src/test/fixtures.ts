import { useAppStore } from "@/stores/appStore";
import type {
  CategoryView,
  Settings,
  Task,
  WidgetData,
} from "@/types";

export function makeCategory(
  overrides: Partial<CategoryView> = {},
): CategoryView {
  return {
    id: "cat-inbox",
    name: "Inbox",
    color: "#7A8494",
    isDefault: true,
    sortOrder: 0,
    createdAt: "2026-01-01T00:00:00Z",
    taskCount: 0,
    pendingCount: 0,
    ...overrides,
  };
}

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "task-1",
    title: "Write the report",
    description: "",
    dueDate: "2026-03-10",
    startDate: null,
    dueTime: null,
    categoryId: "cat-work",
    priority: "medium",
    status: "pending",
    completedAt: null,
    createdAt: "2026-03-09T00:00:00Z",
    updatedAt: "2026-03-09T00:00:00Z",
    recurrenceSeriesId: null,
    recurrenceInstanceDate: null,
    ...overrides,
  };
}

export function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    theme: "system",
    alwaysOnTop: true,
    launchAtStartup: true,
    defaultCategoryId: "cat-inbox",
    startupBehavior: "silent",
    language: "en",
    widgetWidth: null,
    widgetHeight: null,
    widgetX: null,
    widgetY: null,
    ...overrides,
  };
}

export function makeWidget(
  overrides: Partial<WidgetData> = {},
): WidgetData {
  const todayTasks = overrides.todayTasks ?? [];
  const completed = todayTasks.filter((task) => task.status === "completed").length;
  return {
    today: "2026-03-10",
    hasTodayPlans: todayTasks.length > 0,
    todayTasks,
    todayTotal: todayTasks.length,
    todayCompleted: completed,
    overdueTasks: [],
    upcomingGroups: [],
    showUpcoming: false,
    ...overrides,
  };
}

export function resetStore() {
  useAppStore.setState({
    ready: true,
    bootError: null,
    settings: makeSettings(),
    categories: [
      makeCategory(),
      makeCategory({ id: "cat-work", name: "Work", color: "#6F72C9", sortOrder: 1 }),
    ],
    widget: makeWidget(),
    series: [],
    tasks: [],
    tasksLoading: false,
    managerSection: "today",
    managerQuery: null,
    editor: { open: false, task: null, presetTitle: "" },
    quickAddNonce: 0,
    toast: null,
  });
}
