import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Check } from "lucide-react";

import ManagerPage from "@/pages/ManagerPage";
import WidgetPage from "@/pages/WidgetPage";
import { TaskEditorDialog } from "@/components/tasks/TaskEditorDialog";
import { Toast } from "@/components/ui/Toast";
import { useAppStore } from "@/stores/appStore";

function resolveWindowLabel(): "widget" | "manager" {
  try {
    return getCurrentWindow().label === "manager" ? "manager" : "widget";
  } catch {
    const params = new URLSearchParams(window.location.search);
    return params.get("window") === "manager" ? "manager" : "widget";
  }
}

const windowLabel = resolveWindowLabel();

function BrandMark() {
  return (
    <div
      className="mx-auto flex h-11 w-11 items-center justify-center rounded-[13px] text-white"
      style={{
        background: "linear-gradient(145deg, #6583ff 0%, #3f5ade 100%)",
        boxShadow:
          "0 8px 20px -6px rgba(74,102,235,0.6), inset 0 1px 0 rgba(255,255,255,0.28)",
      }}
    >
      <Check size={20} strokeWidth={3.1} />
    </div>
  );
}

export default function App() {
  const bootstrap = useAppStore((state) => state.bootstrap);
  const ready = useAppStore((state) => state.ready);
  const bootError = useAppStore((state) => state.bootError);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (bootError) {
    return (
      <div className="app-surface flex h-full items-center justify-center p-8 text-center">
        <div className="card-surface w-full max-w-sm rounded-[18px] p-6">
          <BrandMark />
          <h1 className="mt-4 font-display text-[16px] font-semibold tracking-[-0.015em] text-fg">
            Daymark could not start
          </h1>
          <p className="mt-2 break-words text-[12px] leading-relaxed text-muted">
            {bootError}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 h-9 rounded-[10px] bg-accent-solid px-4 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.2),inset_0_1px_0_rgba(255,255,255,0.18)] transition-colors hover:bg-accent-solid-hover"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="app-surface flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <BrandMark />
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
        </div>
      </div>
    );
  }

  return (
    <>
      {windowLabel === "manager" ? <ManagerPage /> : <WidgetPage />}
      <TaskEditorDialog />
      <Toast />
    </>
  );
}
