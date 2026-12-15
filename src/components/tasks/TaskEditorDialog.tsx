import { useEffect, useMemo, useState } from "react";
import { Info, Repeat, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import {
  FieldLabel,
  Input,
  Select,
  Textarea,
} from "@/components/ui/Input";
import { useAppStore } from "@/stores/appStore";
import { todayISO, weekdayIndex } from "@/utils/dates";
import type {
  Priority,
  RecurrenceSeries,
  RecurrenceType,
} from "@/types";

const WEEKDAYS = [
  { value: 1, label: "M" },
  { value: 2, label: "T" },
  { value: 3, label: "W" },
  { value: 4, label: "T" },
  { value: 5, label: "F" },
  { value: 6, label: "S" },
  { value: 7, label: "S" },
];

const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string }[] = [
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "monthly", label: "Every month" },
  { value: "yearly", label: "Every year" },
  { value: "custom", label: "Custom interval" },
];

export function TaskEditorDialog() {
  const editor = useAppStore((state) => state.editor);
  const closeEditor = useAppStore((state) => state.closeEditor);
  const categories = useAppStore((state) => state.categories);
  const settings = useAppStore((state) => state.settings);
  const seriesList = useAppStore((state) => state.series);
  const createTask = useAppStore((state) => state.createTask);
  const updateTask = useAppStore((state) => state.updateTask);
  const createSeries = useAppStore((state) => state.createSeries);
  const updateSeries = useAppStore((state) => state.updateSeries);
  const deleteTask = useAppStore((state) => state.deleteTask);
  const deleteSeries = useAppStore((state) => state.deleteSeries);

  const editing = editor.task;
  const seriesForTask: RecurrenceSeries | undefined = useMemo(() => {
    if (!editing?.recurrenceSeriesId) return undefined;
    return seriesList.find((item) => item.id === editing.recurrenceSeriesId);
  }, [editing?.recurrenceSeriesId, seriesList]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(todayISO());
  const [startDate, setStartDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [categoryId, setCategoryId] = useState("cat-inbox");
  const [priority, setPriority] = useState<Priority>("medium");

  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [ruleMode, setRuleMode] = useState(false);
  const [recurrenceType, setRecurrenceType] =
    useState<RecurrenceType>("daily");
  const [interval, setInterval] = useState("1");
  const [weekdays, setWeekdays] = useState<number[]>([1]);
  const [dayOfMonth, setDayOfMonth] = useState("");
  const [ruleStart, setRuleStart] = useState(todayISO());
  const [ruleEnd, setRuleEnd] = useState("");

  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!editor.open) return;
    setSaving(false);
    setDeleteOpen(false);
    setRuleMode(false);

    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description);
      setDueDate(editing.dueDate);
      setStartDate(editing.startDate ?? "");
      setDueTime(editing.dueTime ?? "");
      setCategoryId(editing.categoryId);
      setPriority(editing.priority);
      setRepeatEnabled(Boolean(editing.recurrenceSeriesId));
      if (seriesForTask) {
        applySeriesToRuleForm(seriesForTask);
      } else {
        resetRuleForm(editing.dueDate, editing.dueTime ?? "");
      }
    } else {
      setTitle(editor.presetTitle);
      setDescription("");
      setDueDate(todayISO());
      setStartDate("");
      setDueTime("");
      setCategoryId(settings.defaultCategoryId);
      setPriority("medium");
      setRepeatEnabled(false);
      resetRuleForm(todayISO(), "");
    }
  }, [
    editor.open,
    editor.presetTitle,
    editing?.id,
    settings.defaultCategoryId,
  ]);

  function applySeriesToRuleForm(series: RecurrenceSeries) {
    setRecurrenceType(series.recurrenceType);
    setInterval(String(series.interval));
    setWeekdays(
      series.weekdays.length
        ? series.weekdays
        : [weekdayIndex(series.startDate)],
    );
    setDayOfMonth(series.dayOfMonth ? String(series.dayOfMonth) : "");
    setRuleStart(series.startDate);
    setRuleEnd(series.endDate ?? "");
  }

  function resetRuleForm(start: string, time: string) {
    setRecurrenceType("daily");
    setInterval("1");
    setWeekdays([weekdayIndex(start || todayISO())]);
    setDayOfMonth("");
    setRuleStart(start || todayISO());
    setRuleEnd("");
    if (time) setDueTime(time);
  }

  const toggleWeekday = (day: number) => {
    setWeekdays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day].sort((a, b) => a - b),
    );
  };

  const ruleFields = (
    <div className="rounded-[12px] border border-line/80 bg-surface-muted/40 p-3.5">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor="rule-type">Repeats</FieldLabel>
          <Select
            id="rule-type"
            value={recurrenceType}
            onChange={(event) =>
              setRecurrenceType(event.target.value as RecurrenceType)
            }
          >
            {RECURRENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <FieldLabel htmlFor="rule-interval">Interval</FieldLabel>
          <div className="flex items-center gap-2">
            <Input
              id="rule-interval"
              type="number"
              min={1}
              max={3650}
              value={interval}
              onChange={(event) => setInterval(event.target.value)}
            />
            <span className="shrink-0 text-xs text-muted">
              {recurrenceType === "weekly"
                ? "week(s)"
                : recurrenceType === "monthly"
                  ? "month(s)"
                  : recurrenceType === "yearly"
                    ? "year(s)"
                    : "day(s)"}
            </span>
          </div>
        </div>
      </div>

      {recurrenceType === "weekly" ? (
        <div className="mt-3">
          <FieldLabel>On these days</FieldLabel>
          <div className="flex gap-1.5">
            {WEEKDAYS.map((day) => (
              <button
                key={day.value}
                type="button"
                aria-pressed={weekdays.includes(day.value)}
                onClick={() => toggleWeekday(day.value)}
                className={`h-8 w-8 rounded-[9px] border text-[11.5px] font-medium transition-all duration-150 ${
                  weekdays.includes(day.value)
                    ? "border-transparent bg-accent-solid text-white shadow-[0_2px_6px_-1px_rgba(74,102,235,0.45)]"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {recurrenceType === "monthly" ? (
        <div className="mt-3">
          <FieldLabel htmlFor="rule-day">Day of month</FieldLabel>
          <Input
            id="rule-day"
            type="number"
            min={1}
            max={31}
            placeholder="31"
            value={dayOfMonth}
            onChange={(event) => setDayOfMonth(event.target.value)}
          />
          <p className="mt-1 text-[11px] text-muted">
            Months without this day use their last day.
          </p>
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor="rule-start">Starts</FieldLabel>
          <Input
            id="rule-start"
            type="date"
            value={ruleStart}
            onChange={(event) => setRuleStart(event.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="rule-end">Ends (optional)</FieldLabel>
          <Input
            id="rule-end"
            type="date"
            value={ruleEnd}
            onChange={(event) => setRuleEnd(event.target.value)}
          />
        </div>
      </div>
    </div>
  );

  const handleSave = async () => {
    if (!title.trim()) {
      useAppStore.getState().showToast("Give the task a title first", "error");
      return;
    }
    if (ruleMode && seriesForTask) {
      if (!ruleStart) {
        useAppStore.getState().showToast("Choose a start date", "error");
        return;
      }
      setSaving(true);
      const result = await updateSeries({
        id: seriesForTask.id,
        title,
        description,
        categoryId,
        priority,
        recurrenceType,
        interval: Number(interval) || 1,
        weekdays: recurrenceType === "weekly" ? weekdays : [],
        dayOfMonth:
          recurrenceType === "monthly"
            ? Number(dayOfMonth) || Number(ruleStart.slice(8, 10))
            : null,
        startDate: ruleStart,
        endDate: ruleEnd || null,
        dueTime: dueTime || null,
      });
      setSaving(false);
      if (result) closeEditor();
      return;
    }

    if (editing) {
      setSaving(true);
      const result = await updateTask({
        id: editing.id,
        title,
        description,
        dueDate,
        startDate: startDate || null,
        dueTime: dueTime || null,
        categoryId,
        priority,
      });
      setSaving(false);
      if (result) closeEditor();
      return;
    }

    setSaving(true);
    if (repeatEnabled) {
      if (!ruleStart) {
        setSaving(false);
        useAppStore.getState().showToast("Choose a start date", "error");
        return;
      }
      const result = await createSeries({
        title,
        description,
        categoryId,
        priority,
        recurrenceType,
        interval: Number(interval) || 1,
        weekdays: recurrenceType === "weekly" ? weekdays : [],
        dayOfMonth:
          recurrenceType === "monthly"
            ? Number(dayOfMonth) || Number(ruleStart.slice(8, 10))
            : null,
        startDate: ruleStart,
        endDate: ruleEnd || null,
        dueTime: dueTime || null,
      });
      setSaving(false);
      if (result) closeEditor();
      return;
    }

    const result = await createTask({
      title,
      description,
      dueDate,
      startDate: startDate || null,
      dueTime: dueTime || null,
      categoryId,
      priority,
    });
    setSaving(false);
    if (result) closeEditor();
  };

  const dialogTitle = ruleMode
    ? "Edit repeating series"
    : editing
      ? "Edit task"
      : repeatEnabled
        ? "New repeating task"
        : "New task";

  return (
    <>
      <Dialog
        open={editor.open}
        onClose={closeEditor}
        title={dialogTitle}
        description={
          ruleMode
            ? "Future pending instances follow the new rule. Completed history is kept."
            : editing?.recurrenceSeriesId
              ? "Changes here apply to this instance only."
              : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeEditor} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : ruleMode ? "Save series" : "Save task"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <FieldLabel htmlFor="task-title">Title</FieldLabel>
            <Input
              id="task-title"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to be done?"
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  void handleSave();
                }
              }}
            />
          </div>

          <div>
            <FieldLabel htmlFor="task-description">Notes</FieldLabel>
            <Textarea
              id="task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional details"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="task-due">Due date</FieldLabel>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={ruleMode}
              />
            </div>
            <div>
              <FieldLabel htmlFor="task-time">Time</FieldLabel>
              <Input
                id="task-time"
                type="time"
                value={dueTime}
                onChange={(event) => setDueTime(event.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="task-category">Category</FieldLabel>
              <Select
                id="task-category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="task-start">Start date (optional)</FieldLabel>
              <Input
                id="task-start"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                disabled={ruleMode}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Priority</FieldLabel>
            <div className="flex gap-2">
              {(["low", "medium", "high"] as Priority[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPriority(value)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border px-2 py-1.5 text-[11.5px] font-medium capitalize transition-all duration-150 ${
                    priority === value
                      ? "border-accent/50 bg-accent-soft text-accent shadow-[var(--shadow-xs)]"
                      : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
                  }`}
                >
                  <span
                    className="h-[6px] w-[6px] rounded-full"
                    style={{ backgroundColor: `var(--priority-${value})` }}
                  />
                  {value}
                </button>
              ))}
            </div>
          </div>

          {editing?.recurrenceSeriesId && seriesForTask ? (
            <div className="flex items-center justify-between rounded-[12px] border border-line/80 bg-surface-muted/40 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-[11.5px] text-muted">
                <Repeat size={14} />
                <span>Part of a repeating series</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRuleMode((value) => !value)}
              >
                {ruleMode ? "Back to this task" : "Edit rule"}
              </Button>
            </div>
          ) : null}

          {!editing ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-fg">
                  <Repeat size={15} className="text-muted" />
                  Repeat this task
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={repeatEnabled}
                  onClick={() => {
                    setRepeatEnabled((value) => !value);
                    if (!repeatEnabled) {
                      setRuleStart(dueDate || todayISO());
                      setWeekdays([weekdayIndex(dueDate || todayISO())]);
                    }
                  }}
                  className={`relative inline-flex h-[22px] w-[38px] items-center rounded-full border transition-colors duration-200 ${
                    repeatEnabled
                      ? "border-transparent bg-accent-solid"
                      : "border-line-strong bg-surface-muted"
                  }`}
                >
                  <span
                    className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow-sm transition-transform ${
                      repeatEnabled ? "translate-x-[18px]" : "translate-x-[2px]"
                    }`}
                  />
                </button>
              </div>
              {repeatEnabled ? ruleFields : null}
              {repeatEnabled ? (
                <p className="flex items-start gap-1.5 text-[11px] text-muted">
                  <Info size={12} className="mt-[1px] shrink-0" />
                  Instances are generated automatically for the next 30 days.
                </p>
              ) : null}
            </div>
          ) : null}

          {ruleMode ? ruleFields : null}

          {editing ? (
            <div className="border-t border-line/60 pt-3">
              <Button
                variant="ghost"
                size="sm"
                className="text-danger hover:bg-danger-soft hover:text-danger"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={14} />
                Delete
              </Button>
            </div>
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this task?"
        description={
          editing?.recurrenceSeriesId && seriesForTask
            ? "This task is part of a repeating series. Choose what should be removed."
            : "This cannot be undone."
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          if (!editing) return;
          void deleteTask(editing.id).then(() => {
            setDeleteOpen(false);
            closeEditor();
          });
        }}
        choices={
          editing?.recurrenceSeriesId && seriesForTask
            ? [
                {
                  label: "Delete only this task",
                  description: "The rest of the series stays in place.",
                  onClick: () => {
                    void deleteTask(editing.id).then(() => {
                      setDeleteOpen(false);
                      closeEditor();
                    });
                  },
                },
                {
                  label: "Delete the series, keep existing tasks",
                  description:
                    "Stops future occurrences; completed and past tasks are kept.",
                  onClick: () => {
                    void deleteSeries(seriesForTask.id, "keep").then(() => {
                      setDeleteOpen(false);
                      closeEditor();
                    });
                  },
                },
                {
                  label: "Delete the series and all its tasks",
                  description: "Removes every instance, including history.",
                  onClick: () => {
                    void deleteSeries(seriesForTask.id, "all").then(() => {
                      setDeleteOpen(false);
                      closeEditor();
                    });
                  },
                },
              ]
            : undefined
        }
      >
        {editing ? (
          <p className="text-sm text-muted">
            “{editing.title}” will be removed from Daymark.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
