// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { SettingsView } from "./SettingsView";
import { useAppStore } from "@/stores/appStore";
import { api } from "@/services/api";
import {
  makeCategory,
  makeSettings,
  resetStore,
} from "@/test/fixtures";

vi.mock("@/services/api", () => ({
  api: {
    saveSettings: vi.fn(),
    getSettings: vi.fn(),
    listCategories: vi.fn(),
    listRecurrenceSeries: vi.fn(),
    getWidgetData: vi.fn(),
    getDatabasePath: vi.fn(),
    exportData: vi.fn(),
    importData: vi.fn(),
    backupDatabase: vi.fn(),
  },
}));

vi.mock("@tauri-apps/plugin-autostart", () => ({
  enable: vi.fn().mockResolvedValue(undefined),
  disable: vi.fn().mockResolvedValue(undefined),
  isEnabled: vi.fn().mockResolvedValue(true),
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
  save: vi.fn(),
}));

import { disable as disableAutostart } from "@tauri-apps/plugin-autostart";

const mocked = api as unknown as Record<string, ReturnType<typeof vi.fn>>;
const categories = [makeCategory()];

beforeEach(() => {
  vi.clearAllMocks();
  resetStore();
  useAppStore.setState({
    categories,
    settings: makeSettings(),
  });
  mocked.getDatabasePath.mockResolvedValue("C:\\Users\\test\\daymark.db");
  mocked.saveSettings.mockImplementation(async (settings) => settings);
  mocked.getSettings.mockResolvedValue(makeSettings());
});

describe("SettingsView", () => {
  it("shows the database path and omits the removed notifications section", async () => {
    render(<SettingsView />);
    await waitFor(() =>
      expect(screen.getByText("C:\\Users\\test\\daymark.db")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Enable notifications")).not.toBeInTheDocument();
    expect(screen.queryByText("Notifications")).not.toBeInTheDocument();
  });

  it("saves the selected theme", async () => {
    render(<SettingsView />);
    fireEvent.click(screen.getByRole("button", { name: "Light" }));
    await waitFor(() => expect(mocked.saveSettings).toHaveBeenCalled());
    expect(mocked.saveSettings.mock.calls[0][0]).toMatchObject({
      theme: "light",
    });
  });

  it("disables autostart when the toggle is turned off", async () => {
    render(<SettingsView />);
    fireEvent.click(screen.getByRole("switch", { name: "Launch at startup" }));
    await waitFor(() => expect(disableAutostart).toHaveBeenCalled());
    await waitFor(() =>
      expect(mocked.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ launchAtStartup: false }),
      ),
    );
  });

  it("saves the selected startup behavior", async () => {
    render(<SettingsView />);
    fireEvent.change(screen.getByLabelText("On launch"), {
      target: { value: "manager" },
    });
    await waitFor(() =>
      expect(mocked.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ startupBehavior: "manager" }),
      ),
    );
  });

  it("switches the display language", async () => {
    render(<SettingsView />);
    fireEvent.click(screen.getByRole("button", { name: "简体中文" }));
    await waitFor(() =>
      expect(mocked.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ language: "zh" }),
      ),
    );
  });
});
