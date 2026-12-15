import { invoke } from "@tauri-apps/api/core";
import type {
  Category,
  CategoryView,
  CreateTaskInput,
  ImportResult,
  RecurrenceInput,
  RecurrenceSeries,
  Settings,
  Task,
  TaskQuery,
  UpdateSeriesInput,
  UpdateTaskInput,
  WidgetData,
} from "@/types";

export const api = {
  // Categories
  listCategories: () => invoke<CategoryView[]>("list_categories"),
  createCategory: (name: string, color: string) =>
    invoke<Category>("create_category", { name, color }),
  updateCategory: (id: string, name: string, color: string) =>
    invoke<Category>("update_category", { id, name, color }),
  deleteCategory: (id: string, migrateTo: string) =>
    invoke<void>("delete_category", { id, migrateTo }),

  // Tasks
  getWidgetData: (today?: string) =>
    invoke<WidgetData>("get_widget_data", { today: today ?? null }),
  listTasks: (query: TaskQuery) => invoke<Task[]>("list_tasks", { query }),
  getTask: (id: string) => invoke<Task | null>("get_task", { id }),
  createTask: (input: CreateTaskInput) =>
    invoke<Task>("create_task", { input }),
  updateTask: (input: UpdateTaskInput) =>
    invoke<Task>("update_task", { input }),
  setTaskCompleted: (id: string, completed: boolean) =>
    invoke<Task>("set_task_completed", { id, completed }),
  deleteTask: (id: string) => invoke<void>("delete_task", { id }),

  // Recurring series
  listRecurrenceSeries: () =>
    invoke<RecurrenceSeries[]>("list_recurrence_series"),
  createRecurrenceSeries: (input: RecurrenceInput) =>
    invoke<RecurrenceSeries>("create_recurrence_series", { input }),
  updateRecurrenceSeries: (input: UpdateSeriesInput) =>
    invoke<RecurrenceSeries>("update_recurrence_series", { input }),
  deleteRecurrenceSeries: (id: string, mode: "keep" | "all") =>
    invoke<void>("delete_recurrence_series", { id, mode }),
  materializeRecurrences: () =>
    invoke<number>("materialize_recurrences"),

  // Settings and windows
  getSettings: () => invoke<Settings>("get_settings"),
  saveSettings: (settings: Settings) =>
    invoke<Settings>("save_settings", { settings }),
  saveWidgetBounds: (width: number, height: number, x: number, y: number) =>
    invoke<void>("save_widget_bounds", { width, height, x, y }),
  showWidget: () => invoke<void>("show_widget"),
  hideWidget: () => invoke<void>("hide_widget"),
  toggleWidget: () => invoke<void>("toggle_widget"),
  showManager: (section?: string) =>
    invoke<void>("show_manager", { section: section ?? null }),
  resizePanel: (height: number) => invoke<void>("resize_panel", { height }),
  setAlwaysOnTop: (enabled: boolean) =>
    invoke<void>("set_always_on_top", { enabled }),
  quitApp: () => invoke<void>("quit_app"),

  // Data safety
  getDatabasePath: () => invoke<string>("get_database_path"),
  exportData: (path: string) => invoke<string>("export_data", { path }),
  importData: (path: string, mode: "replace" | "merge") =>
    invoke<ImportResult>("import_data", { path, mode }),
  backupDatabase: (path?: string) =>
    invoke<string>("backup_database", { path: path ?? null }),
};
