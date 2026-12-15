// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { WidgetTaskRow } from "./WidgetTaskRow";
import { useAppStore } from "@/stores/appStore";
import { api } from "@/services/api";
import {
  makeCategory,
  makeSettings,
  makeTask,
  makeWidget,
  resetStore,
} from "@/test/fixtures";

vi.mock("@/services/api", () => ({
  api: {
    setTaskCompleted: vi.fn(),
    deleteTask: vi.fn(),
    getWidgetData: vi.fn(),
    listCategories: vi.fn(),
    listRecurrenceSeries: vi.fn(),
    getSettings: vi.fn(),
  },
}));

const mocked = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const categories = [
  makeCategory(),
  makeCategory({ id: "cat-work", name: "Work", color: "#6F72C9", sortOrder: 1 }),
];

beforeEach(() => {
  vi.clearAllMocks();
  resetStore();
  useAppStore.setState({ categories });
  mocked.getWidgetData.mockResolvedValue(makeWidget());
  mocked.listCategories.mockResolvedValue(categories);
  mocked.listRecurrenceSeries.mockResolvedValue([]);
  mocked.getSettings.mockResolvedValue(makeSettings());
  mocked.deleteTask.mockResolvedValue(undefined);
});

describe("WidgetTaskRow", () => {
  it("renders title, category, priority and time", () => {
    const task = makeTask({ dueTime: "09:30", priority: "high" });
    render(<WidgetTaskRow task={task} />);

    expect(screen.getByText("Write the report")).toBeInTheDocument();
    expect(screen.getByText("Work")).toBeInTheDocument();
    expect(screen.getByText("09:30")).toBeInTheDocument();
    expect(screen.getByTitle("High priority")).toBeInTheDocument();
  });

  it("persists completion through the API and updates the widget", async () => {
    const task = makeTask();
    const completed = makeTask({
      status: "completed",
      completedAt: "2026-03-10T09:00:00Z",
    });
    useAppStore.setState({ widget: makeWidget({ todayTasks: [task] }) });
    mocked.getWidgetData.mockResolvedValue(
      makeWidget({ todayTasks: [completed] }),
    );
    mocked.setTaskCompleted.mockResolvedValue(completed);

    render(<WidgetTaskRow task={task} />);
    fireEvent.click(screen.getByRole("checkbox"));

    await waitFor(() =>
      expect(mocked.setTaskCompleted).toHaveBeenCalledWith(task.id, true),
    );
    await waitFor(() =>
      expect(useAppStore.getState().widget?.todayTasks[0].status).toBe(
        "completed",
      ),
    );
  });

  it("opens the editor when the row is clicked", () => {
    const task = makeTask();
    render(<WidgetTaskRow task={task} />);
    fireEvent.click(screen.getByText("Write the report"));
    expect(useAppStore.getState().editor).toMatchObject({
      open: true,
      task,
    });
  });

  it("requires confirmation before deleting", async () => {
    const task = makeTask();
    render(<WidgetTaskRow task={task} />);

    fireEvent.click(screen.getByLabelText("Delete task"));
    expect(await screen.findByText("Delete this task?")).toBeInTheDocument();
    expect(mocked.deleteTask).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(mocked.deleteTask).toHaveBeenCalledWith(task.id),
    );
  });

  it("styles completed tasks with a line-through", () => {
    const task = makeTask({ status: "completed" });
    render(<WidgetTaskRow task={task} />);
    expect(screen.getByText("Write the report").className).toContain(
      "line-through",
    );
  });
});
