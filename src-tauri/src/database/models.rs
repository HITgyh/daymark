use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Priority {
    Low,
    Medium,
    High,
}

impl Default for Priority {
    fn default() -> Self {
        Self::Medium
    }
}

impl Priority {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Low => "low",
            Self::Medium => "medium",
            Self::High => "high",
        }
    }

    pub fn parse(value: &str) -> Self {
        match value {
            "low" => Self::Low,
            "high" => Self::High,
            _ => Self::Medium,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TaskStatus {
    Pending,
    Completed,
}

impl TaskStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Pending => "pending",
            Self::Completed => "completed",
        }
    }

    pub fn parse(value: &str) -> Self {
        match value {
            "completed" => Self::Completed,
            _ => Self::Pending,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RecurrenceType {
    Daily,
    Weekly,
    Monthly,
    Yearly,
    /// Every N days, starting at `start_date`.
    Custom,
}

impl RecurrenceType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Daily => "daily",
            Self::Weekly => "weekly",
            Self::Monthly => "monthly",
            Self::Yearly => "yearly",
            Self::Custom => "custom",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "daily" => Some(Self::Daily),
            "weekly" => Some(Self::Weekly),
            "monthly" => Some(Self::Monthly),
            "yearly" => Some(Self::Yearly),
            "custom" => Some(Self::Custom),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: String,
    pub name: String,
    pub color: String,
    pub is_default: bool,
    pub sort_order: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryView {
    #[serde(flatten)]
    pub category: Category,
    pub task_count: i64,
    pub pending_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub title: String,
    pub description: String,
    /// Local calendar date, `YYYY-MM-DD`.
    pub due_date: Option<String>,
    pub start_date: Option<String>,
    /// Local wall-clock time, `HH:MM`.
    pub due_time: Option<String>,
    pub category_id: String,
    pub priority: Priority,
    pub status: TaskStatus,
    pub completed_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub recurrence_series_id: Option<String>,
    pub recurrence_instance_date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecurrenceSeries {
    pub id: String,
    pub title: String,
    pub description: String,
    pub category_id: String,
    pub priority: Priority,
    pub recurrence_type: RecurrenceType,
    pub interval: i64,
    /// ISO weekdays, 1 = Monday .. 7 = Sunday.
    pub weekdays: Vec<u32>,
    pub day_of_month: Option<u32>,
    pub start_date: String,
    pub end_date: Option<String>,
    pub due_time: Option<String>,
    pub is_active: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpcomingGroup {
    pub date: String,
    pub tasks: Vec<Task>,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetData {
    pub today: String,
    pub has_today_plans: bool,
    pub today_tasks: Vec<Task>,
    pub today_total: i64,
    pub today_completed: i64,
    pub overdue_tasks: Vec<Task>,
    pub upcoming_groups: Vec<UpcomingGroup>,
    pub show_upcoming: bool,
}

/// Platform default for the startup behavior setting when the key has never
/// been saved: macOS starts silently in the menu bar, while Windows/Linux keep
/// their existing behavior of opening the widget.
pub fn default_startup_behavior() -> String {
    if cfg!(target_os = "macos") {
        "silent".to_string()
    } else {
        "widget".to_string()
    }
}

fn default_language() -> String {
    "en".to_string()
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub theme: String,
    pub always_on_top: bool,
    pub launch_at_startup: bool,
    pub default_category_id: String,
    /// "silent" | "widget" | "manager".
    #[serde(default = "default_startup_behavior")]
    pub startup_behavior: String,
    /// "en" | "zh".
    #[serde(default = "default_language")]
    pub language: String,
    pub widget_width: Option<i64>,
    pub widget_height: Option<i64>,
    pub widget_x: Option<i64>,
    pub widget_y: Option<i64>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskQuery {
    #[serde(default)]
    pub search: Option<String>,
    #[serde(default)]
    pub category_id: Option<String>,
    #[serde(default)]
    pub status: Option<TaskStatus>,
    #[serde(default)]
    pub from_date: Option<String>,
    #[serde(default)]
    pub to_date: Option<String>,
    #[serde(default)]
    pub series_id: Option<String>,
    #[serde(default = "default_true")]
    pub include_completed: bool,
    /// Order by due date first (used by the All Tasks / Upcoming views).
    #[serde(default)]
    pub order_by_due: bool,
    #[serde(default)]
    pub unscheduled: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTaskInput {
    pub title: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub due_date: Option<String>,
    #[serde(default)]
    pub start_date: Option<String>,
    #[serde(default)]
    pub due_time: Option<String>,
    #[serde(default)]
    pub category_id: Option<String>,
    #[serde(default)]
    pub priority: Option<Priority>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTaskInput {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub description: Option<String>,
    pub due_date: Option<String>,
    #[serde(default)]
    pub start_date: Option<String>,
    #[serde(default)]
    pub due_time: Option<String>,
    pub category_id: String,
    #[serde(default)]
    pub priority: Option<Priority>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecurrenceInput {
    pub title: String,
    #[serde(default)]
    pub description: Option<String>,
    pub category_id: String,
    #[serde(default)]
    pub priority: Option<Priority>,
    pub recurrence_type: RecurrenceType,
    #[serde(default)]
    pub interval: Option<i64>,
    #[serde(default)]
    pub weekdays: Option<Vec<u32>>,
    #[serde(default)]
    pub day_of_month: Option<u32>,
    pub start_date: String,
    #[serde(default)]
    pub end_date: Option<String>,
    #[serde(default)]
    pub due_time: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSeriesInput {
    pub id: String,
    #[serde(flatten)]
    pub input: RecurrenceInput,
}

impl RecurrenceInput {
    pub fn weekdays_or_empty(&self) -> Vec<u32> {
        self.weekdays
            .clone()
            .unwrap_or_default()
            .into_iter()
            .filter(|d| (1..=7).contains(d))
            .collect()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportBundle {
    pub version: u32,
    pub exported_at: String,
    pub categories: Vec<Category>,
    pub tasks: Vec<Task>,
    pub series: Vec<RecurrenceSeries>,
    pub settings: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub mode: String,
    pub categories: usize,
    pub tasks: usize,
    pub series: usize,
    pub backup_path: Option<String>,
}

