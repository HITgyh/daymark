import { useEffect, useState } from "react";
import { listId, taskDefaults } from "@/lib/taskViews";
import { useAppStore } from "@/stores/appStore";
import type { CategoryView, TaskView } from "@/types";

const VIEW_KEY = "daymark.view";
const readView = () => localStorage.getItem(VIEW_KEY) ?? "today";

export function useWidgetView(categories: CategoryView[], today: string) {
  const tasks = useAppStore(state => state.tasks);
  const loadTasks = useAppStore(state => state.loadTasks);
  const loading = useAppStore(state => state.tasksLoading);
  const [selected, setSelected] = useState(readView);

  // WKWebView may suspend background windows. Recheck when the panel opens.
  useEffect(() => {
    const sync = () => setSelected(readView());
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  const view: TaskView = selected === "upcoming" || selected === "unscheduled" || selected === "all"
    ? selected : categories.some(c => c.id === listId(selected)) ? selected as TaskView : "today";
  const [loaded, setLoaded] = useState<TaskView>("today");

  function selectView(next: TaskView) {
    setSelected(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  useEffect(() => {
    setLoaded("today");
    if (view === "today") return;
    let active = true;
    void loadTasks({
      categoryId: listId(view),
      unscheduled: view === "unscheduled",
      fromDate: view === "upcoming" ? taskDefaults(view, today).dueDate : undefined,
      includeCompleted: false,
      orderByDue: true,
    }).then(() => { if (active) setLoaded(view); });
    return () => { active = false; };
  }, [view, today, loadTasks]);

  return { view, selectView, tasks, loading: loading || loaded !== view };
}
