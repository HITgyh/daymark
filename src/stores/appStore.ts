import { create } from "zustand";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  disable as disableAutostart,
  enable as enableAutostart,
} from "@tauri-apps/plugin-autostart";

import { api } from "@/services/api";
import { translate } from "@/lib/i18n";
import { errorMessage, isTauri } from "@/lib/utils";
import { todayISO } from "@/utils/dates";
import type {
  CategoryView,
  CreateTaskInput,
  Language,
  ManagerSection,
  RecurrenceInput,
  RecurrenceSeries,
  Settings,
  Task,
  TaskQuery,
  Theme,
  UpdateSeriesInput,
  UpdateTaskInput,
  WidgetData,
} from "@/types";

export type ToastKind = "info" | "success" | "error";

export interface ToastMessage {
  id: number;
  message: string;
  kind: ToastKind;
}

interface EditorState {
  defaults?: { dueDate: string | null; categoryId?: string };
  open: boolean;
  task: Task | null;
  presetTitle: string;
}

interface AppStore {
  ready: boolean;
  bootError: string | null;
  settings: Settings;
  categories: CategoryView[];
  widget: WidgetData | null;
  series: RecurrenceSeries[];
  tasks: Task[];
  tasksLoading: boolean;
  managerSection: ManagerSection;
  managerQuery: TaskQuery | null;
  editor: EditorState;
  quickAddNonce: number;
  toast: ToastMessage | null;

  bootstrap: () => Promise<void>;
  refreshWidget: () => Promise<void>;
  refreshCategories: () => Promise<void>;
  refreshSeries: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshManager: () => Promise<void>;
  refreshAll: () => Promise<void>;
  loadTasks: (query: TaskQuery) => Promise<void>;

  createTask: (input: CreateTaskInput) => Promise<Task | null>;
  updateTask: (input: UpdateTaskInput) => Promise<Task | null>;
  toggleTask: (task: Task, completed: boolean) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  createCategory: (name: string, color: string) => Promise<boolean>;
  updateCategory: (id: string, name: string, color: string) => Promise<boolean>;
  deleteCategory: (id: string, migrateTo: string) => Promise<boolean>;

  createSeries: (input: RecurrenceInput) => Promise<RecurrenceSeries | null>;
  updateSeries: (input: UpdateSeriesInput) => Promise<RecurrenceSeries | null>;
  deleteSeries: (id: string, mode: "keep" | "all") => Promise<boolean>;

  saveSettings: (patch: Partial<Settings>) => Promise<boolean>;
  setLaunchAtStartup: (enabled: boolean) => Promise<void>;
  setManagerSection: (section: ManagerSection) => void;

  openEditor: (task?: Task | null, presetTitle?: string, defaults?: EditorState["defaults"]) => void;
  closeEditor: () => void;
  requestQuickAdd: () => void;

  exportData: (path: string) => Promise<void>;
  importData: (path: string, mode: "replace" | "merge") => Promise<boolean>;
  backupDatabase: () => Promise<string | null>;

  showToast: (message: string, kind?: ToastKind) => void;
  clearToast: () => void;
}

const defaultSettings: Settings = {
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
};

let bootstrapping = false;
let listenersInstalled = false;
let systemThemeListenerInstalled = false;
let toastCounter = 0;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
// Only the newest manager query may write into `tasks`; switching sections
// quickly can otherwise let a slower response overwrite the newer view.
let managerRequestSeq = 0;

function applyLanguage(language: Language) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  }
}

function applyTheme(theme: Theme) {
  const resolveDark = () =>
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", resolveDark());
  // Keep the native title bar (and window chrome) in step with the in-app
  // theme instead of always following the OS. "system" passes null so the
  // title bar continues to follow the OS itself.
  if (isTauri()) {
    void getCurrentWindow()
      .setTheme(theme === "system" ? null : theme)
      .then(() => {
        // Re-evaluate after the window theme is applied in case the webview's
        // prefers-color-scheme changed with it.
        document.documentElement.classList.toggle("dark", resolveDark());
      })
      .catch((error) => {
        console.error("daymark: could not apply native window theme", error);
      });
  }
}

function scheduleRefresh(get: () => AppStore) {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    void get().refreshAll();
  }, 150);
}

async function installListeners(get: () => AppStore) {
  if (listenersInstalled || !isTauri()) return;
  listenersInstalled = true;
  try {
    await listen("daymark:data-changed", () => scheduleRefresh(get));
    await listen("daymark:day-changed", () => scheduleRefresh(get));
    await listen("daymark:add-task", () => get().requestQuickAdd());
    await listen<string>("daymark:navigate", (event) => {
      const section = event.payload as ManagerSection;
      if (
        ["today", "upcoming", "all", "categories", "settings"].includes(section)
      ) {
        get().setManagerSection(section);
      }
    });
  } catch (error) {
    listenersInstalled = false;
    console.error("daymark: could not install event listeners", error);
  }
}

function patchWidgetTask(
  widget: WidgetData | null,
  id: string,
  update: (task: Task) => Task,
  removeFromOverdue: boolean,
): WidgetData | null {
  if (!widget) return widget;
  const todayTasks = widget.todayTasks.map((task) =>
    task.id === id ? update(task) : task,
  );
  const overdueTasks = removeFromOverdue
    ? widget.overdueTasks.filter((task) => task.id !== id)
    : widget.overdueTasks.map((task) => (task.id === id ? update(task) : task));
  const upcomingGroups = widget.upcomingGroups.map((group) => ({
    ...group,
    tasks: group.tasks.map((task) => (task.id === id ? update(task) : task)),
  }));
  const todayCompleted = todayTasks.filter(
    (task) => task.status === "completed",
  ).length;
  return {
    ...widget,
    todayTasks,
    overdueTasks,
    upcomingGroups,
    todayCompleted,
  };
}

export const useAppStore = create<AppStore>()((set, get) => ({
  ready: false,
  bootError: null,
  settings: defaultSettings,
  categories: [],
  widget: null,
  series: [],
  tasks: [],
  tasksLoading: false,
  managerSection: "today",
  managerQuery: null,
  editor: { open: false, task: null, presetTitle: "" },
  quickAddNonce: 0,
  toast: null,

  bootstrap: async () => {
    if (get().ready || bootstrapping) return;
    bootstrapping = true;
    try {
      const [settings, categories, widget, series] = await Promise.all([
        api.getSettings(),
        api.listCategories(),
        api.getWidgetData(),
        api.listRecurrenceSeries(),
      ]);
      set({ settings, categories, widget, series, ready: true, bootError: null });
      applyTheme(settings.theme);
      applyLanguage(settings.language);
      if (!systemThemeListenerInstalled) {
        window
          .matchMedia("(prefers-color-scheme: dark)")
          .addEventListener("change", () =>
            applyTheme(useAppStore.getState().settings.theme),
          );
        systemThemeListenerInstalled = true;
      }
      if (isTauri()) {
        try {
          await api.setAlwaysOnTop(settings.alwaysOnTop);
        } catch {
          // The window may not be ready yet; it is applied again on save.
        }
        await installListeners(get);
      }
    } catch (error) {
      set({ bootError: errorMessage(error) });
    } finally {
      bootstrapping = false;
    }
  },

  refreshWidget: async () => {
    try {
      set({ widget: await api.getWidgetData() });
    } catch (error) {
      console.error("daymark: refresh widget failed", error);
    }
  },

  refreshCategories: async () => {
    try {
      set({ categories: await api.listCategories() });
    } catch (error) {
      console.error("daymark: refresh categories failed", error);
    }
  },

  refreshSeries: async () => {
    try {
      set({ series: await api.listRecurrenceSeries() });
    } catch (error) {
      console.error("daymark: refresh series failed", error);
    }
  },

  refreshSettings: async () => {
    try {
      const settings = await api.getSettings();
      set({ settings });
      applyTheme(settings.theme);
      applyLanguage(settings.language);
    } catch (error) {
      console.error("daymark: refresh settings failed", error);
    }
  },

  refreshManager: async () => {
    const query = get().managerQuery;
    if (!query) return;
    const seq = ++managerRequestSeq;
    try {
      const tasks = await api.listTasks(query);
      if (seq === managerRequestSeq) set({ tasks, tasksLoading: false });
    } catch (error) {
      console.error("daymark: refresh manager failed", error);
    }
  },

  refreshAll: async () => {
    await Promise.all([
      get().refreshWidget(),
      get().refreshCategories(),
      get().refreshSeries(),
      get().refreshSettings(),
      get().refreshManager(),
    ]);
  },

  loadTasks: async (query: TaskQuery) => {
    const seq = ++managerRequestSeq;
    set({ managerQuery: query, tasksLoading: true });
    try {
      const tasks = await api.listTasks(query);
      if (seq === managerRequestSeq) {
        set({ tasks, tasksLoading: false });
      }
    } catch (error) {
      if (seq === managerRequestSeq) set({ tasksLoading: false });
      get().showToast(errorMessage(error), "error");
    }
  },

  createTask: async (input) => {
    try {
      const task = await api.createTask(input);
      await get().refreshAll();
      return task;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return null;
    }
  },

  updateTask: async (input) => {
    try {
      const task = await api.updateTask(input);
      await get().refreshAll();
      return task;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return null;
    }
  },

  toggleTask: async (task, completed) => {
    try {
      // Persist first, then paint: the checkbox never claims a state that the
      // database rejected.
      const updated = await api.setTaskCompleted(task.id, completed);
      set({
        widget: patchWidgetTask(
          get().widget,
          task.id,
          () => updated,
          completed,
        ),
      });
      await get().refreshAll();
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      await get().refreshAll();
    }
  },

  deleteTask: async (id) => {
    try {
      await api.deleteTask(id);
      await get().refreshAll();
    } catch (error) {
      get().showToast(errorMessage(error), "error");
    }
  },

  createCategory: async (name, color) => {
    try {
      await api.createCategory(name, color);
      await get().refreshAll();
      return true;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return false;
    }
  },

  updateCategory: async (id, name, color) => {
    try {
      await api.updateCategory(id, name, color);
      await get().refreshAll();
      return true;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return false;
    }
  },

  deleteCategory: async (id, migrateTo) => {
    try {
      await api.deleteCategory(id, migrateTo);
      await get().refreshAll();
      return true;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return false;
    }
  },

  createSeries: async (input) => {
    try {
      const series = await api.createRecurrenceSeries(input);
      await get().refreshAll();
      return series;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return null;
    }
  },

  updateSeries: async (input) => {
    try {
      const series = await api.updateRecurrenceSeries(input);
      await get().refreshAll();
      return series;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return null;
    }
  },

  deleteSeries: async (id, mode) => {
    try {
      await api.deleteRecurrenceSeries(id, mode);
      await get().refreshAll();
      return true;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return false;
    }
  },

  saveSettings: async (patch) => {
    const previous = get().settings;
    const next = { ...previous, ...patch };
    set({ settings: next });
    applyTheme(next.theme);
    applyLanguage(next.language);
    if (patch.alwaysOnTop !== undefined && isTauri()) {
      try {
        await api.setAlwaysOnTop(patch.alwaysOnTop);
      } catch (error) {
        console.error("daymark: could not apply always-on-top", error);
      }
    }
    try {
      const saved = await api.saveSettings(next);
      set({ settings: saved });
      applyLanguage(saved.language);
      return true;
    } catch (error) {
      set({ settings: previous });
      applyTheme(previous.theme);
      applyLanguage(previous.language);
      get().showToast(errorMessage(error), "error");
      return false;
    }
  },

  setLaunchAtStartup: async (enabled) => {
    try {
      if (enabled) {
        await enableAutostart();
      } else {
        await disableAutostart();
      }
      await get().saveSettings({ launchAtStartup: enabled });
    } catch (error) {
      get().showToast(errorMessage(error), "error");
    }
  },

  setManagerSection: (section) => set({ managerSection: section }),

  openEditor: (task = null, presetTitle = "", defaults) =>
    set({ editor: { open: true, task, presetTitle, defaults } }),

  closeEditor: () =>
    set({ editor: { open: false, task: null, presetTitle: "" } }),

  requestQuickAdd: () =>
    set((state) => ({ quickAddNonce: state.quickAddNonce + 1 })),

  exportData: async (path) => {
    try {
      const written = await api.exportData(path);
      const language = get().settings.language;
      get().showToast(
        translate(language, "toast.exported", { path: written }),
        "success",
      );
    } catch (error) {
      get().showToast(errorMessage(error), "error");
    }
  },

  importData: async (path, mode) => {
    try {
      const result = await api.importData(path, mode);
      await get().refreshAll();
      const language = get().settings.language;
      get().showToast(
        translate(language, "toast.imported", {
          tasks: result.tasks,
          series: result.series,
          backup: result.backupPath ?? translate(language, "common.created"),
        }),
        "success",
      );
      return true;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return false;
    }
  },

  backupDatabase: async () => {
    try {
      const path = await api.backupDatabase();
      const language = get().settings.language;
      get().showToast(
        translate(language, "toast.backedUp", { path }),
        "success",
      );
      return path;
    } catch (error) {
      get().showToast(errorMessage(error), "error");
      return null;
    }
  },

  showToast: (message, kind = "info") => {
    const id = ++toastCounter;
    set({ toast: { id, message, kind } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 4000);
  },

  clearToast: () => set({ toast: null }),
}));

export const quickAddToday = (title: string): CreateTaskInput => ({
  title,
  dueDate: todayISO(),
  categoryId: useAppStore.getState().settings.defaultCategoryId,
  priority: "medium",
});
