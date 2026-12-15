import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

import { api } from "@/services/api";
import { debounce, isTauri } from "@/lib/utils";

/** Persists the widget position and size so it survives restarts. */
export function useWidgetBounds() {
  useEffect(() => {
    if (!isTauri()) return;
    const window = getCurrentWindow();
    let disposed = false;

    const save = debounce(async () => {
      try {
        const [size, position] = await Promise.all([
          window.innerSize(),
          window.outerPosition(),
        ]);
        await api.saveWidgetBounds(size.width, size.height, position.x, position.y);
      } catch (error) {
        console.error("daymark: could not save widget bounds", error);
      }
    }, 700);

    const unlistenMoved = window.onMoved(() => save());
    const unlistenResized = window.onResized(() => save());

    return () => {
      disposed = true;
      void unlistenMoved.then((fn) => {
        if (disposed) fn();
      });
      void unlistenResized.then((fn) => {
        if (disposed) fn();
      });
    };
  }, []);
}
