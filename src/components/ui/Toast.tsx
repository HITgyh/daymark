import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { cn } from "@/lib/utils";

export function Toast() {
  const toast = useAppStore((state) => state.toast);
  const clearToast = useAppStore((state) => state.clearToast);
  const { t } = useI18n();

  if (!toast) return null;

  const Icon =
    toast.kind === "error"
      ? AlertCircle
      : toast.kind === "success"
        ? CheckCircle2
        : Info;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex justify-center px-4">
      <div
        role="status"
        className={cn(
          "pointer-events-auto flex max-w-[92vw] items-start gap-2 rounded-[12px] border px-3.5 py-2.5 text-[12.5px] shadow-[var(--shadow-md)] animate-rise",
          toast.kind === "error"
            ? "border-danger/25 bg-raised text-danger"
            : toast.kind === "success"
              ? "border-accent/25 bg-raised text-fg"
              : "border-line bg-raised text-fg",
        )}
      >
        <Icon
          size={15}
          className={cn(
            "mt-[2px] shrink-0",
            toast.kind === "success" && "text-accent",
          )}
        />
        <span className="min-w-0 break-words leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          className="ml-1 shrink-0 rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
          aria-label={t("common.dismiss")}
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
