import type { TaskView } from "@/types";
import { addDaysISO } from "@/utils/dates";

export function listId(view: string) {
  return view.startsWith("list:") ? view.slice(5) : undefined;
}

export function taskDefaults(view: TaskView, today: string) {
  return {
    dueDate: view === "today" ? today : view === "upcoming" ? addDaysISO(today, 1) : null,
    categoryId: listId(view),
  };
}
