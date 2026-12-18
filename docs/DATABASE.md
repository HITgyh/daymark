# Database schema

Daymark uses a single SQLite file, opened with:

* `journal_mode = WAL`
* `foreign_keys = ON`
* `synchronous = NORMAL`
* `busy_timeout = 5000 ms`

Schema version is tracked with `PRAGMA user_version` (currently `3`). Migrations
run inside a transaction; `migrate` is idempotent and also ensures Inbox and settings keys exist.

Migration history:

* **v1** — initial schema (tasks, categories, recurrence series, recurrence
  exceptions, reminders, settings).
* **v2** — reminder feature removed: drops the `reminders` table and deletes the
  obsolete `notifications_enabled` setting. Existing tasks are untouched.

* **v3** — rebuilds tasks with nullable due dates and recreates the indexes.
  Fresh installations get four removable starter lists in addition to Inbox.

Default location:

```
Windows: %APPDATA%\com.daymark.app\daymark.db
macOS:   ~/Library/Application Support/com.daymark.app/daymark.db
```

with WAL sidecars (`daymark.db-wal`, `daymark.db-shm`) and an optional
`backups/` folder managed by the app next to the database. On macOS
`app_config_dir` and `app_data_dir` resolve to the same
`~/Library/Application Support/com.daymark.app` folder, so the window-state
file lives there too.

## Time and identity conventions

* IDs are UUID v4 strings, except the five preset categories which use stable ids
  (`cat-inbox`, `cat-study`, `cat-work`, `cat-personal`, `cat-health`).
* `due_date`, `start_date`, `recurrence_instance_date` and `start_date` on a
  series are **local calendar dates** stored as `YYYY-MM-DD`.
* `due_time` is a local wall-clock `HH:MM`.
* Audit timestamps (`created_at`, `updated_at`, `completed_at`) are **UTC
  RFC 3339 strings** with second precision (`2026-12-13T09:30:00Z`).

## Tables

### categories

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT PK | UUID or preset id. |
| `name` | TEXT NOT NULL UNIQUE | Case-insensitive uniqueness enforced in the DAO. |
| `color` | TEXT NOT NULL | `#RRGGBB`, low-saturation palette. |
| `is_default` | INTEGER NOT NULL | 1 for preset lists. Only cat-inbox is protected from deletion. |
| `sort_order` | INTEGER NOT NULL | Display order. |
| `created_at` | TEXT NOT NULL | UTC RFC 3339. |

Deleting a custom category requires a migration target: tasks, recurrence
series and the default-category setting are moved to the target in the same
transaction.

### recurrence_series

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT PK | |
| `title`, `description` | TEXT | Copied into each generated instance. |
| `category_id` | TEXT FK → categories | `ON DELETE RESTRICT`. |
| `priority` | TEXT | `low|medium|high`. |
| `recurrence_type` | TEXT | `daily|weekly|monthly|yearly|custom`. |
| `interval` | INTEGER | Every N units; `custom` = every N days. |
| `weekdays` | TEXT | JSON array of ISO weekdays 1–7 (weekly rules). |
| `day_of_month` | INTEGER | 1–31 for monthly rules; clamped by the engine. |
| `start_date` | TEXT | Local date; rule anchor. |
| `end_date` | TEXT NULL | Inclusive. |
| `due_time` | TEXT NULL | `HH:MM` copied to instances. |
| `is_active` | INTEGER | 1 by default. |
| `created_at`, `updated_at` | TEXT | |

### tasks

| Column | Type | Notes |
| --- | --- | --- |
| `id` | TEXT PK | |
| `title` | TEXT NOT NULL | Trimmed, max 500 chars. |
| `description` | TEXT NOT NULL DEFAULT '' | |
| `due_date` | TEXT | Local date or NULL for unscheduled tasks. |
| `start_date` | TEXT NULL | Optional local date. |
| `due_time` | TEXT NULL | `HH:MM`. |
| `category_id` | TEXT FK → categories | `ON DELETE RESTRICT`; migration is mandatory. |
| `priority` | TEXT | CHECK `low|medium|high`, default `medium`. |
| `status` | TEXT | CHECK `pending|completed`. |
| `completed_at` | TEXT NULL | UTC RFC 3339. |
| `created_at`, `updated_at` | TEXT NOT NULL | |
| `recurrence_series_id` | TEXT NULL FK → recurrence_series | `ON DELETE SET NULL` keeps detached history. |
| `recurrence_instance_date` | TEXT NULL | Original occurrence date, not the editable due date. |

Indexes:

* `idx_tasks_due_date` — Today/Upcoming/Overdue queries.
* `idx_tasks_status` — pending filters.
* `idx_tasks_category` — category views and deletion migration.
* `idx_tasks_series` — series instance listing.
* `idx_tasks_series_instance` — **unique partial index** on
  `(recurrence_series_id, recurrence_instance_date)` where
  `recurrence_series_id IS NOT NULL`. This is the duplicate-generation guard.

### recurrence_exceptions

| Column | Type | Notes |
| --- | --- | --- |
| `series_id` | TEXT FK → series | `ON DELETE CASCADE`. |
| `instance_date` | TEXT | Local date of a deleted instance. |
| `created_at` | TEXT | |
| PK | `(series_id, instance_date)` | |

When a user deletes a single recurring instance, an exception row is written so
materialization skips that date forever.

### settings

Key/value store.

| Key | Default |
| --- | --- |
| `theme` | `system` (`light|dark|system`) |
| `always_on_top` | `true` |
| `launch_at_startup` | `true` |
| `default_category_id` | `cat-inbox` |
| `widget_width`, `widget_height`, `widget_x`, `widget_y` | absent until measured |

Widget bounds are written live by the frontend on move/resize (debounced) and
act as the primary geometry mirror; the window-state plugin's JSON file is a
secondary snapshot.

## Export format (version 3)

```json
{
  "version": 3,
  "exportedAt": "2026-12-15T10:00:00Z",
  "categories": [ ... ],
  "tasks": [ ... ],
  "series": [ ... ],
  "settings": { "theme": "system", "...": "..." }
}
```

Legacy version-1 exports still import: their `reminders` array, nested task
`reminder` objects and `notifications_enabled` setting are ignored/dropped.

Import validation rejects: unsupported versions, duplicate ids/names, invalid
dates/times, malformed colors, missing category references, missing series
references (unless merging into an existing row), and duplicate
`(series, instance_date)` pairs. The database is backed up with `VACUUM INTO`
before the transaction starts.
