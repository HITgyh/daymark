export type Priority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "completed";
export type RecurrenceType = "daily" | "weekly" | "monthly" | "yearly" | "custom";
export type Theme = "light" | "dark" | "system";
export type Language = "en" | "zh";
export type StartupBehavior = "silent" | "widget" | "manager";
export type TaskView = "today" | "upcoming" | "all" | "unscheduled" | `list:${string}`;
export type ManagerSection =
  | TaskView
  | "completed"
  | "categories"
  | "settings";

export interface Category {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface CategoryView extends Category {
  taskCount: number;
  pendingCount: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  /** Local calendar date, YYYY-MM-DD. */
  dueDate: string | null;
  startDate: string | null;
  /** Local wall-clock time, HH:MM. */
  dueTime: string | null;
  categoryId: string;
  priority: Priority;
  status: TaskStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  recurrenceSeriesId: string | null;
  recurrenceInstanceDate: string | null;
}

export interface RecurrenceSeries {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  priority: Priority;
  recurrenceType: RecurrenceType;
  interval: number;
  /** ISO weekdays: 1 = Monday ... 7 = Sunday. */
  weekdays: number[];
  dayOfMonth: number | null;
  startDate: string;
  endDate: string | null;
  dueTime: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpcomingGroup {
  date: string;
  tasks: Task[];
  count: number;
}

export interface WidgetData {
  today: string;
  hasTodayPlans: boolean;
  todayTasks: Task[];
  todayTotal: number;
  todayCompleted: number;
  overdueTasks: Task[];
  upcomingGroups: UpcomingGroup[];
  showUpcoming: boolean;
}

export interface Settings {
  theme: Theme;
  alwaysOnTop: boolean;
  launchAtStartup: boolean;
  defaultCategoryId: string;
  startupBehavior: StartupBehavior;
  language: Language;
  widgetWidth: number | null;
  widgetHeight: number | null;
  widgetX: number | null;
  widgetY: number | null;
}

export interface TaskQuery {
  search?: string | null;
  categoryId?: string | null;
  status?: TaskStatus | null;
  fromDate?: string | null;
  toDate?: string | null;
  seriesId?: string | null;
  includeCompleted?: boolean;
  orderByDue?: boolean;
  unscheduled?: boolean;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  startDate?: string | null;
  dueTime?: string | null;
  categoryId?: string | null;
  priority?: Priority | null;
}

export interface UpdateTaskInput {
  id: string;
  title: string;
  description?: string | null;
  dueDate: string | null;
  startDate?: string | null;
  dueTime?: string | null;
  categoryId: string;
  priority?: Priority | null;
}

export interface RecurrenceInput {
  title: string;
  description?: string | null;
  categoryId: string;
  priority?: Priority | null;
  recurrenceType: RecurrenceType;
  interval?: number | null;
  weekdays?: number[] | null;
  dayOfMonth?: number | null;
  startDate: string;
  endDate?: string | null;
  dueTime?: string | null;
}

export interface UpdateSeriesInput extends RecurrenceInput {
  id: string;
}

export interface ImportResult {
  mode: "replace" | "merge";
  categories: number;
  tasks: number;
  series: number;
  backupPath: string | null;
}
