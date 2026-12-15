import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useI18n } from "@/lib/useI18n";

interface Choice {
  label: string;
  description?: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "danger";
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Optional extra choices, e.g. "delete this instance" vs "delete series". */
  choices?: Choice[];
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
  choices,
  children,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      className="max-w-[420px]"
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            {cancelLabel ?? t("common.cancel")}
          </Button>
          {choices?.length ? null : (
            <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
              {confirmLabel ?? t("common.confirm")}
            </Button>
          )}
        </>
      }
    >
      {children}
      {choices?.length ? (
        <div className="mt-2 flex flex-col gap-2">
          {choices.map((choice) => (
            <button
              key={choice.label}
              type="button"
              onClick={choice.onClick}
              className="rounded-[12px] border border-line/80 bg-surface px-3.5 py-3 text-left transition-all duration-150 hover:border-line-strong hover:bg-surface-muted/60 hover:shadow-[var(--shadow-xs)]"
            >
              <span className="block text-[13px] font-medium text-fg">
                {choice.label}
              </span>
              {choice.description ? (
                <span className="mt-1 block text-[11.5px] leading-relaxed text-muted">
                  {choice.description}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </Dialog>
  );
}
