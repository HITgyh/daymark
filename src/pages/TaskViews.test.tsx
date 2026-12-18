// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api } from "@/services/api";
import { useAppStore } from "@/stores/appStore";
import { makeTask, makeWidget, resetStore } from "@/test/fixtures";
import WidgetPage from "./WidgetPage";
import ManagerPage from "./ManagerPage";

beforeEach(() => {
  resetStore();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.spyOn(api, "listTasks").mockResolvedValue([makeTask({ dueDate: null })]);
});

it("switches widget lists and quick adds without assigning today's date", async () => {
  const create = vi.spyOn(api, "createTask").mockImplementation(() => new Promise(() => {}));
  render(<WidgetPage />);
  fireEvent.click(screen.getByRole("combobox"));
  fireEvent.click(screen.getByRole("option", { name: "Work" }));
  expect(await screen.findByText("Write the report")).toBeInTheDocument();
  expect(api.listTasks).toHaveBeenCalledWith(expect.objectContaining({ categoryId: "cat-work" }));
  expect(localStorage.getItem("daymark.view")).toBe("list:cat-work");
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "Draft" } });
  fireEvent.submit(input.closest("form")!);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ categoryId: "cat-work", dueDate: null }));
});

it("keeps completed today collapsed while showing a distant task", () => {
  const task = makeTask({ id: "later", dueDate: "2026-04-20", title: "Later" });
  useAppStore.setState({ widget: makeWidget({
    todayTasks: [makeTask({ status: "completed" })],
    upcomingGroups: [{ date: task.dueDate!, tasks: [task], count: 1 }],
    showUpcoming: true,
  }) });
  render(<WidgetPage />);
  expect(screen.getByText("Later")).toBeVisible();
  expect(screen.getByText("Write the report").closest("details")).not.toHaveAttribute("open");
});

it("opens a list and distinguishes it from the unscheduled view", async () => {
  render(<ManagerPage />);
  fireEvent.click(screen.getByRole("button", { name: "Work" }));
  await screen.findByText("Write the report");
  fireEvent.click(screen.getByRole("button", { name: /new task/i }));
  expect(useAppStore.getState().editor.defaults).toEqual({ categoryId: "cat-work", dueDate: null });
  fireEvent.click(screen.getByRole("button", { name: "Unscheduled" }));
  await waitFor(() => expect(api.listTasks).toHaveBeenLastCalledWith(
    expect.objectContaining({ categoryId: null, unscheduled: true }),
  ));
});

it("restores a saved list and falls back to Today for a removed list", async () => {
  localStorage.setItem("daymark.view", "list:cat-work");
  const page = render(<WidgetPage />);
  await screen.findByText("Write the report");
  expect(screen.getByRole("combobox")).toHaveTextContent("Work");
  page.unmount();
  localStorage.setItem("daymark.view", "list:deleted");
  render(<WidgetPage />);
  expect(screen.getByRole("combobox")).toHaveTextContent("Today");
});

it("opens list creation from the sidebar and returns to management", () => {
  render(<ManagerPage />);
  fireEvent.click(screen.getByRole("button", { name: "New list" }));
  expect(screen.getByRole("dialog")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(useAppStore.getState().managerSection).toBe("categories");
});

it("loads completed tasks across all lists", async () => {
  vi.mocked(api.listTasks).mockResolvedValue([makeTask({ status: "completed", dueDate: null })]);
  render(<ManagerPage />);
  fireEvent.click(screen.getByRole("button", { name: "Completed" }));
  expect(await screen.findByText("Write the report")).toBeVisible();
  expect(api.listTasks).toHaveBeenCalledWith(expect.objectContaining({
    categoryId: null, status: "completed", includeCompleted: true,
  }));
});

it("navigates the picker by keyboard and dismisses without changing selection", async () => {
  render(<WidgetPage />);
  const picker = screen.getByRole("combobox");
  fireEvent.keyDown(picker, { key: "Enter" });
  expect(screen.getByRole("option", { selected: true })).toHaveTextContent("Today");
  fireEvent.keyDown(picker, { key: "End" });
  fireEvent.keyDown(picker, { key: "Escape" });
  expect(picker).toHaveTextContent("Today");
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.click(picker);
  fireEvent.pointerDown(document.body);
  expect(picker).toHaveAttribute("aria-expanded", "false");
  fireEvent.keyDown(picker, { key: "End" });
  fireEvent.keyDown(picker, { key: "Enter" });
  await screen.findByText("Write the report");
  expect(picker).toHaveTextContent("Work");
});
