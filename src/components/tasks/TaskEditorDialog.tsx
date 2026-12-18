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
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { addDaysISO, todayISO, weekdayIndex } from "@/utils/dates";
import type {
  Priority,
  RecurrenceSeries,
  RecurrenceType,
} from "@/types";

const WEEKDAYS = [
  { value: 1, labelKey: "editor.weekday.1" },
  { value: 2, labelKey: "editor.weekday.2" },
  { value: 3, labelKey: "editor.weekday.3" },
  { value: 4, labelKey: "editor.weekday.4" },
  { value: 5, labelKey: "editor.weekday.5" },
  { value: 6, labelKey: "editor.weekday.6" },
  { value: 7, labelKey: "editor.weekday.7" },
] as const;

const RECURRENCE_OPTIONS = [
  { value: "daily", labelKey: "editor.repeat.daily" },
  { value: "weekly", labelKey: "editor.repeat.weekly" },
  { value: "monthly", labelKey: "editor.repeat.monthly" },
  { value: "yearly", labelKey: "editor.repeat.yearly" },
  { value: "custom", labelKey: "editor.repeat.custom" },
] as const;

const PRIORITY_OPTIONS = [
  { value: "low", labelKey: "priority.low" },
  { value: "medium", labelKey: "priority.medium" },
  { value: "high", labelKey: "priority.high" },
] as const;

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
  const { language, t } = useI18n();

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
      setDueDate(editing.dueDate ?? "");
      setStartDate(editing.startDate ?? "");
      setDueTime(editing.dueTime ?? "");
      setCategoryId(editing.categoryId);
      setPriority(editing.priority);
      setRepeatEnabled(Boolean(editing.recurrenceSeriesId));
      if (seriesForTask) {
        applySeriesToRuleForm(seriesForTask);
      } else {
        resetRuleForm(editing.dueDate ?? "", editing.dueTime ?? "");
      }
    } else {
      setTitle(editor.presetTitle);
      setDescription("");
      setDueDate(editor.defaults ? editor.defaults.dueDate ?? "" : todayISO());
      setStartDate("");
      setDueTime("");
      setCategoryId(editor.defaults?.categoryId ?? settings.defaultCategoryId);
      setPriority("medium");
      setRepeatEnabled(false);
      resetRuleForm(todayISO(), "");
    }
  }, [
    editor.open,
    editor.presetTitle,
    editor.defaults,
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
          <FieldLabel htmlFor="rule-type">{t("editor.repeats")}</FieldLabel>
          <Select
            id="rule-type"
            value={recurrenceType}
            onChange={(event) =>
              setRecurrenceType(event.target.value as RecurrenceType)
            }
          >
            {RECURRENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <FieldLabel htmlFor="rule-interval">{t("editor.interval")}</FieldLabel>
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
                ? t("editor.unit.week")
                : recurrenceType === "monthly"
                  ? t("editor.unit.month")
                  : recurrenceType === "yearly"
                    ? t("editor.unit.year")
                    : t("editor.unit.day")}
            </span>
          </div>
        </div>
      </div>

      {recurrenceType === "weekly" ? (
        <div className="mt-3">
          <FieldLabel>{t("editor.onTheseDays")}</FieldLabel>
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
                {t(day.labelKey)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {recurrenceType === "monthly" ? (
        <div className="mt-3">
          <FieldLabel htmlFor="rule-day">{t("editor.dayOfMonth")}</FieldLabel>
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
            {t("editor.dayOfMonthHint")}
          </p>
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor="rule-start">{t("editor.starts")}</FieldLabel>
          <Input
            id="rule-start"
            type="date"
            value={ruleStart}
            onChange={(event) => setRuleStart(event.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="rule-end">{t("editor.ends")}</FieldLabel>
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
      useAppStore.getState().showToast(t("editor.titleRequired"), "error");
      return;
    }
    if (ruleMode && seriesForTask) {
      if (!ruleStart) {
        useAppStore.getState().showToast(t("editor.startRequired"), "error");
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
        dueDate: dueDate || null,
        startDate: startDate || null,
        dueTime: dueDate && dueTime || null,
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
        useAppStore.getState().showToast(t("editor.startRequired"), "error");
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
      dueDate: dueDate || null,
      startDate: startDate || null,
      dueTime: dueDate && dueTime || null,
      categoryId,
      priority,
    });
    setSaving(false);
    if (result) closeEditor();
  };

  const dialogTitle = ruleMode
    ? t("editor.dialogTitle.editSeries")
    : editing
      ? t("editor.dialogTitle.editTask")
      : repeatEnabled
        ? t("editor.dialogTitle.newSeries")
        : t("editor.dialogTitle.newTask");

  return (
    <>
      <Dialog
        open={editor.open}
        onClose={closeEditor}
        title={dialogTitle}
        description={
          ruleMode
            ? t("editor.description.ruleMode")
            : editing?.recurrenceSeriesId
              ? t("editor.description.instanceOnly")
              : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeEditor} disabled={saving}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" onClick={handleSave} disabled={saving}>
              {saving
                ? t("common.saving")
                : ruleMode
                  ? t("editor.saveSeries")
                  : t("editor.saveTask")}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <FieldLabel htmlFor="task-title">{t("editor.titleLabel")}</FieldLabel>
            <Input
              id="task-title"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t("editor.titlePlaceholder")}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  void handleSave();
                }
              }}
            />
          </div>

          <div>
            <FieldLabel htmlFor="task-description">{t("editor.notesLabel")}</FieldLabel>
            <Textarea
              id="task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("editor.notesPlaceholder")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="task-due">{t("editor.dueDate")}</FieldLabel>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(event) => {
                  setDueDate(event.target.value);
                  if (!event.target.value) setDueTime("");
                }}
                required={Boolean(editing?.recurrenceSeriesId)}
                disabled={ruleMode || repeatEnabled}
              />
            </div>
            <div>
              <FieldLabel htmlFor="task-time">{t("editor.time")}</FieldLabel>
              <Input
                id="task-time"
                disabled={!dueDate && !ruleMode && !repeatEnabled}
                type="time"
                value={dueTime}
                onChange={(event) => setDueTime(event.target.value)}
              />
            </div>
          </div>

          {!ruleMode && !repeatEnabled && (
            <div className="flex gap-2">
              {(["noDate", "today", "tomorrow"] as const).map((key) => {
                const date = key === "noDate" ? "" : addDaysISO(todayISO(), key === "today" ? 0 : 1);
                if (!date && editing?.recurrenceSeriesId) return null;
                return (
                  <button key={key} type="button" aria-pressed={dueDate === date}
                    className="rounded-lg bg-surface-muted px-3 py-1 text-xs text-muted hover:text-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
                    onClick={() => { setDueDate(date); if (!date) setDueTime(""); }}>
                    {t(`date.${key}`)}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="task-category">{t("editor.category")}</FieldLabel>
              <Select
                id="task-category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {categoryDisplayName(category, language)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="task-start">{t("editor.startDate")}</FieldLabel>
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
            <FieldLabel>{t("editor.priority")}</FieldLabel>
            <div className="flex gap-2">
              {PRIORITY_OPTIONS.map(({ value, labelKey }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPriority(value)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border px-2 py-1.5 text-[11.5px] font-medium transition-all duration-150 ${
                    priority === value
                      ? "border-accent/50 bg-accent-soft text-accent shadow-[var(--shadow-xs)]"
                      : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
                  }`}
                >
                  <span
                    className="h-[6px] w-[6px] rounded-full"
                    style={{ backgroundColor: `var(--priority-${value})` }}
                  />
                  {t(labelKey)}
                </button>
              ))}
            </div>
          </div>

          {editing?.recurrenceSeriesId && seriesForTask ? (
            <div className="flex items-center justify-between rounded-[12px] border border-line/80 bg-surface-muted/40 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-[11.5px] text-muted">
                <Repeat size={14} />
                <span>{t("editor.seriesNote")}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRuleMode((value) => !value)}
              >
                {ruleMode ? t("editor.backToTask") : t("editor.editRule")}
              </Button>
            </div>
          ) : null}

          {!editing ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-fg">
                  <Repeat size={15} className="text-muted" />
                  {t("editor.repeatThisTask")}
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
                  {t("editor.instancesHint")}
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
                {t("common.delete")}
              </Button>
            </div>
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        title={t("task.deleteTitle")}
        description={
          editing?.recurrenceSeriesId && seriesForTask
            ? t("editor.deleteDescriptionSeries")
            : t("task.deleteDescription")
        }
        confirmLabel={t("common.delete")}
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
                  label: t("editor.choice.instance.label"),
                  description: t("editor.choice.instance.description"),
                  onClick: () => {
                    void deleteTask(editing.id).then(() => {
                      setDeleteOpen(false);
                      closeEditor();
                    });
                  },
                },
                {
                  label: t("editor.choice.keep.label"),
                  description: t("editor.choice.keep.description"),
                  onClick: () => {
                    void deleteSeries(seriesForTask.id, "keep").then(() => {
                      setDeleteOpen(false);
                      closeEditor();
                    });
                  },
                },
                {
                  label: t("editor.choice.all.label"),
                  description: t("editor.choice.all.description"),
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
            {t("editor.willRemoveSeries", { title: editing.title })}
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
