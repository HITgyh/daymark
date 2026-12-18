// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import PanelPage from "./PanelPage";
import { useAppStore } from "@/stores/appStore";
import { api } from "@/services/api";
import {
  makeSettings,
  makeTask,
  makeWidget,
  resetStore,
} from "@/test/fixtures";

vi.mock("@/services/api", () => ({
  api: {
    resizePanel: vi.fn(),
    showWidget: vi.fn(),
    showManager: vi.fn(),
    quitApp: vi.fn(),
    setAlwaysOnTop: vi.fn(),
    getWidgetData: vi.fn(),
    listCategories: vi.fn(),
    listTasks: vi.fn(),
    listRecurrenceSeries: vi.fn(),
    getSettings: vi.fn(),
  },
}));

const mocked = api as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocked.listTasks.mockResolvedValue([]);
  resetStore();
  mocked.resizePanel.mockResolvedValue(undefined);
  mocked.showWidget.mockResolvedValue(undefined);
  mocked.showManager.mockResolvedValue(undefined);
  mocked.quitApp.mockResolvedValue(undefined);
  mocked.getWidgetData.mockResolvedValue(makeWidget());
  mocked.listCategories.mockResolvedValue(useAppStore.getState().categories);
  mocked.listRecurrenceSeries.mockResolvedValue([]);
  mocked.getSettings.mockResolvedValue(makeSettings());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("PanelPage", () => {
  it("lists today's tasks read-only, including completed ones", () => {
    const pending = makeTask({ id: "t1", title: "Morning standup" });
    const completed = makeTask({
      id: "t2",
      title: "Ship the fix",
      status: "completed",
      completedAt: "2026-03-10T09:00:00Z",
    });
    useAppStore.setState({
      widget: makeWidget({ todayTasks: [pending, completed] }),
    });

    render(<PanelPage />);

    expect(screen.getByText("Morning standup")).toBeInTheDocument();
    expect(screen.getByText("Ship the fix").className).toContain("line-through");
    expect(screen.getByText("1 / 2 completed")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Edit task")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Delete task")).not.toBeInTheDocument();
  });

  it("shows overdue and upcoming groups", () => {
    const overdue = makeTask({
      id: "t1",
      title: "Late task",
      dueDate: "2026-03-08",
    });
    const upcoming = makeTask({
      id: "t2",
      title: "Tomorrow task",
      dueDate: "2026-03-11",
    });
    useAppStore.setState({
      widget: makeWidget({
        todayTasks: [],
        hasTodayPlans: false,
        overdueTasks: [overdue],
        upcomingGroups: [
          { date: "2026-03-11", tasks: [upcoming], count: 1 },
        ],
        showUpcoming: true,
      }),
    });

    render(<PanelPage />);

    expect(screen.getByText("OVERDUE")).toBeInTheDocument();
    expect(screen.getByText("Late task")).toBeInTheDocument();
    expect(screen.getByText(/2d overdue/)).toBeInTheDocument();
    expect(screen.getByText("TOMORROW")).toBeInTheDocument();
    expect(screen.getByText("Tomorrow task")).toBeInTheDocument();
  });

  it("previews distant dates after today is complete and hides finished rows", () => {
    const future = makeTask({ id: "later", title: "Next year", dueDate: "2027-03-10" });
    useAppStore.setState({ widget: makeWidget({
      todayTasks: [makeTask({ status: "completed" })],
      upcomingGroups: [{ date: future.dueDate!, tasks: [future], count: 1 }],
      showUpcoming: true,
    }) });
    render(<PanelPage />);
    expect(screen.getByText("Write the report").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByText("2027-03-10")).toBeVisible();
    expect(screen.getByText("Next year")).toBeVisible();
    expect(screen.queryByText("No upcoming tasks.")).toBeNull();
  });

  it("follows the widget list and rechecks an empty view on focus", async () => {
    mocked.listTasks.mockResolvedValueOnce([makeTask({ dueDate: null, categoryId: "cat-work" })]);
    render(<PanelPage />);
    localStorage.setItem("daymark.view", "list:cat-work");
    fireEvent(window, new StorageEvent("storage", { key: "daymark.view" }));
    expect(await screen.findByText("Write the report")).toBeVisible();
    expect(mocked.listTasks).toHaveBeenCalledWith(expect.objectContaining({
      categoryId: "cat-work", includeCompleted: false,
    }));
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    localStorage.setItem("daymark.view", "unscheduled");
    fireEvent.focus(window);
    expect(await screen.findByText("No pending tasks")).toBeVisible();
    expect(screen.queryByText("Write the report")).toBeNull();
    expect(mocked.listTasks).toHaveBeenLastCalledWith(expect.objectContaining({ unscheduled: true }));
  });

  it("provides Open Widget, Open Today, Settings and Quit actions", () => {
    render(<PanelPage />);

    fireEvent.click(screen.getByRole("button", { name: "Open Widget" }));
    expect(mocked.showWidget).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Open Today" }));
    expect(mocked.showManager).toHaveBeenCalledWith("today");

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(mocked.showManager).toHaveBeenCalledWith("settings");

    fireEvent.click(screen.getByRole("button", { name: "Quit App" }));
    expect(mocked.quitApp).toHaveBeenCalledTimes(1);
  });

  it("renders in Chinese when the language setting is zh", () => {
    resetStore();
    useAppStore.setState({
      settings: makeSettings({ language: "zh" }),
      widget: makeWidget({
        todayTasks: [makeTask({ id: "t1", title: "买牛奶" })],
      }),
    });
    render(<PanelPage />);

    expect(screen.getByText("今日")).toBeInTheDocument();
    expect(screen.getByText("打开悬浮窗")).toBeInTheDocument();
    expect(screen.getByText("打开今日页面")).toBeInTheDocument();
    expect(screen.getByText("退出应用")).toBeInTheDocument();
  });
});
