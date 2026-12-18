import { useState } from "react";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";

import { CategoryDot } from "@/components/common/CategoryDot";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { FieldLabel, Input, Select } from "@/components/ui/Input";
import { categoryDisplayName } from "@/lib/categories";
import { useI18n } from "@/lib/useI18n";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/appStore";
import type { MessageKey } from "@/lib/i18n";
import type { CategoryView } from "@/types";

const PALETTE = [
  "#5B82D9",
  "#6F72C9",
  "#4E9A82",
  "#C77D9B",
  "#D9822B",
  "#7A8494",
  "#8A6FB8",
  "#4E8FB0",
];

function taskCountLabel(
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
  count: number,
): string {
  return count === 1
    ? t("widget.taskCount.one", { count })
    : t("widget.taskCount.other", { count });
}

function findDefaultTarget(targets: CategoryView[]): CategoryView | undefined {
  return (
    targets.find(
      (category) =>
        category.id === "cat-inbox" || category.name.toLowerCase() === "inbox",
    ) ?? targets[0]
  );
}

export function CategoriesView({ startCreating, onCreatedOrClosed }: { startCreating: boolean; onCreatedOrClosed: () => void }) {
  const categories = useAppStore((state) => state.categories);
  const createCategory = useAppStore((state) => state.createCategory);
  const updateCategory = useAppStore((state) => state.updateCategory);
  const deleteCategory = useAppStore((state) => state.deleteCategory);
  const showToast = useAppStore((state) => state.showToast);
  const { language, t } = useI18n();

  const [formOpen, setFormOpen] = useState(startCreating);
  const [editing, setEditing] = useState<CategoryView | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PALETTE[0]);
  const [deleting, setDeleting] = useState<CategoryView | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [saving, setSaving] = useState(false);

  const closeForm = () => {
    setFormOpen(false);
    if (startCreating) onCreatedOrClosed();
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setColor(PALETTE[0]);
    setFormOpen(true);
  };

  const openEdit = (category: CategoryView) => {
    setEditing(category);
    setName(categoryDisplayName(category, language));
    setColor(category.color);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) {
      showToast(t("categoriesView.toastName"), "error");
      return;
    }
    setSaving(true);
    const saved = editing
      ? await updateCategory(editing.id, trimmed, color)
      : await createCategory(trimmed, color);
    setSaving(false);
    if (saved) closeForm();
  };

  const openDelete = (category: CategoryView) => {
    const targets = categories.filter((item) => item.id !== category.id);
    const fallback = findDefaultTarget(targets);
    if (!fallback) {
      showToast(t("categoriesView.toastNeedAnother"), "error");
      return;
    }
    setMoveTo(fallback.id);
    setDeleting(category);
  };

  const deleteTargets = deleting
    ? categories.filter((category) => category.id !== deleting.id)
    : [];

  const handleDelete = async () => {
    if (!deleting || saving) return;
    const target =
      moveTo || findDefaultTarget(deleteTargets)?.id || undefined;
    if (!target || !deleteTargets.some((category) => category.id === target)) {
      showToast(t("categoriesView.toastChooseTarget"), "error");
      return;
    }
    setSaving(true);
    const removed = await deleteCategory(deleting.id, target);
    setSaving(false);
    if (removed) setDeleting(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <span className="count-pill px-2.5 py-1 text-[11px]">
          {categories.length === 1
            ? t("categoriesView.count.one", { count: categories.length })
            : t("categoriesView.count.other", { count: categories.length })}
        </span>
        <Button variant="primary" onClick={openCreate} className="shrink-0">
          <Plus size={16} />
          {t("categoriesView.new")}
        </Button>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<Tag size={22} />}
          title={t("categoriesView.emptyTitle")}
          description={t("categoriesView.emptyDescription")}
        >
          <Button variant="subtle" size="sm" className="mt-3" onClick={openCreate}>
            <Plus size={14} />
            {t("categoriesView.new")}
          </Button>
        </EmptyState>
      ) : (
        <div className="card-surface divide-y divide-line/60 overflow-hidden rounded-[16px]">
          {categories.map((category) => (
            <div
              key={category.id}
              className="flex items-center gap-3.5 px-4 py-3.5 transition-colors duration-150 hover:bg-surface-muted/40"
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px]"
                style={{
                  backgroundColor: `color-mix(in srgb, ${category.color} 12%, transparent)`,
                }}
              >
                <CategoryDot color={category.color} size={9} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13.5px] font-medium tracking-[-0.005em] text-fg">
                    {categoryDisplayName(category, language)}
                  </span>
                  {category.isDefault ? (
                    <span className="shrink-0 rounded-full border border-line/80 bg-surface-muted/70 px-2 py-[2px] text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                      {t("categoriesView.builtin")}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  {taskCountLabel(t, category.taskCount)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("categoriesView.editAria", { name: categoryDisplayName(category, language) })}
                  title={t("common.edit")}
                  onClick={() => openEdit(category)}
                >
                  <Pencil size={14} />
                </Button>
                {category.id === "cat-inbox" ? null : (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                    aria-label={t("categoriesView.deleteAria", { name: categoryDisplayName(category, language) })}
                    title={t("common.delete")}
                    onClick={() => openDelete(category)}
                  >
                    <Trash2 size={14} />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={formOpen}
        onClose={() => closeForm()}
        title={
          editing
            ? t("categoriesView.editTitle")
            : t("categoriesView.newTitle")
        }
        description={
          editing
            ? t("categoriesView.editDescription")
            : t("categoriesView.newDescription")
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => closeForm()}
              disabled={saving}
            >
              {t("common.cancel")}
            </Button>
            <Button variant="primary" onClick={() => void handleSave()} disabled={saving}>
              {saving
                ? t("common.saving")
                : editing
                  ? t("categoriesView.saveChanges")
                  : t("categoriesView.create")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="category-name">
              {t("categoriesView.nameLabel")}
            </FieldLabel>
            <Input
              id="category-name"
              autoFocus
              maxLength={40}
              value={name}
              placeholder={t("categoriesView.namePlaceholder")}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void handleSave();
              }}
            />
          </div>

          <div>
            <FieldLabel>{t("categoriesView.colorLabel")}</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {PALETTE.map((swatch) => {
                const selected = color.toLowerCase() === swatch.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={t("categoriesView.useColor", { color: swatch })}
                    aria-pressed={selected}
                    onClick={() => setColor(swatch)}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 border-transparent shadow-sm transition-all duration-150",
                      selected
                        ? "scale-110 ring-2 ring-accent ring-offset-2 ring-offset-raised"
                        : "hover:scale-105",
                    )}
                    style={{ backgroundColor: swatch }}
                  />
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-muted">
                {t("categoriesView.custom")}
              </span>
              <input
                type="color"
                aria-label={t("categoriesView.customColorAria")}
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="h-8 w-12 cursor-pointer rounded-md border border-line bg-surface p-1"
              />
              <span className="font-mono text-[11px] uppercase text-subtle">
                {color}
              </span>
            </div>
          </div>

          <div className="card-surface flex items-center gap-2.5 rounded-[12px] px-3.5 py-3">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-[8px]"
              style={{
                backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
              }}
            >
              <CategoryDot color={color} size={8} />
            </span>
            <span className="truncate text-[13px] font-medium text-fg">
              {name.trim() || t("categoriesView.previewPlaceholder")}
            </span>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title={t("categoriesView.deleteTitle", {
          name: deleting
            ? categoryDisplayName(deleting, language)
            : t("manager.categories"),
        })}
        description={t("categoriesView.deleteDescription")}
        confirmLabel={t("categoriesView.deleteConfirm")}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      >
        <div>
          <FieldLabel htmlFor="category-migrate">
            {t("categoriesView.moveToLabel")}
          </FieldLabel>
          <Select
            id="category-migrate"
            value={moveTo}
            onChange={(event) => setMoveTo(event.target.value)}
          >
            {deleteTargets.map((category) => (
              <option key={category.id} value={category.id}>
                {categoryDisplayName(category, language)}
              </option>
            ))}
          </Select>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            {t("categoriesView.moveToHint")}
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
