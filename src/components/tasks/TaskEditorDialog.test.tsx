// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TaskEditorDialog } from "./TaskEditorDialog";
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
    createTask: vi.fn(),
    updateTask: vi.fn(),
    createRecurrenceSeries: vi.fn(),
    updateRecurrenceSeries: vi.fn(),
    deleteTask: vi.fn(),
    deleteRecurrenceSeries: vi.fn(),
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
});

describe("TaskEditorDialog", () => {
  it("creates a plain task and closes", async () => {
    const created = makeTask({ title: "New task" });
    mocked.createTask.mockResolvedValue(created);
    useAppStore.getState().openEditor(null);
    render(<TaskEditorDialog />);

    // Reminder UI is intentionally gone.
    expect(screen.queryByText("Reminder")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "New task" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save task" }));

    await waitFor(() => expect(mocked.createTask).toHaveBeenCalledTimes(1));
    const input = mocked.createTask.mock.calls[0][0];
    expect(input.title).toBe("New task");
    expect(input).not.toHaveProperty("reminderOffsetMinutes");
    await waitFor(() =>
      expect(useAppStore.getState().editor.open).toBe(false),
    );
  });

  it("clears a task's date and time together", async () => {
    mocked.updateTask.mockResolvedValue(makeTask({ dueDate: null }));
    useAppStore.getState().openEditor(makeTask({ dueTime: "10:30" }));
    render(<TaskEditorDialog />);
    fireEvent.click(screen.getByRole("button", { name: "No date" }));
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mocked.updateTask).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: null, dueTime: null }),
    ));
  });

  it("refuses to save without a title", () => {
    useAppStore.getState().openEditor(null);
    render(<TaskEditorDialog />);
    fireEvent.click(screen.getByRole("button", { name: "Save task" }));
    expect(mocked.createTask).not.toHaveBeenCalled();
    expect(useAppStore.getState().toast?.message).toMatch(/title/i);
  });

  it("updates an existing task without reminder fields", async () => {
    const task = makeTask();
    mocked.updateTask.mockResolvedValue(task);
    useAppStore.getState().openEditor(task);
    render(<TaskEditorDialog />);

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Updated title" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save task" }));

    await waitFor(() => expect(mocked.updateTask).toHaveBeenCalledTimes(1));
    const input = mocked.updateTask.mock.calls[0][0];
    expect(input.id).toBe(task.id);
    expect(input.title).toBe("Updated title");
    expect(input).not.toHaveProperty("reminderOffsetMinutes");
  });

  it("creates a recurring series when repeat is enabled", async () => {
    mocked.createRecurrenceSeries.mockResolvedValue({
      id: "series-1",
      title: "Daily review",
      description: "",
      categoryId: "cat-inbox",
      priority: "medium",
      recurrenceType: "daily",
      interval: 1,
      weekdays: [],
      dayOfMonth: null,
      startDate: "2026-03-10",
      endDate: null,
      dueTime: null,
      isActive: true,
      createdAt: "2026-03-10T00:00:00Z",
      updatedAt: "2026-03-10T00:00:00Z",
    });
    useAppStore.getState().openEditor(null);
    render(<TaskEditorDialog />);

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Daily review" },
    });
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Save task" }));

    await waitFor(() =>
      expect(mocked.createRecurrenceSeries).toHaveBeenCalledTimes(1),
    );
    expect(mocked.createTask).not.toHaveBeenCalled();
    expect(mocked.createRecurrenceSeries.mock.calls[0][0]).toMatchObject({
      title: "Daily review",
      recurrenceType: "daily",
    });
  });
});
