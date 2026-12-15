import { useEffect, useState, type ReactNode } from "react";
import {
  Database,
  Download,
  Monitor,
  Moon,
  Sun,
  Upload,
} from "lucide-react";
import { open, save } from "@tauri-apps/plugin-dialog";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { api } from "@/services/api";
import { categoryDisplayName } from "@/lib/categories";
import { isMacOS } from "@/lib/platform";
import { useI18n } from "@/lib/useI18n";
import { useAppStore } from "@/stores/appStore";
import { cn, errorMessage } from "@/lib/utils";
import type {
  Language,
  StartupBehavior,
  Theme,
} from "@/types";

const THEME_OPTIONS: {
  value: Theme;
  labelKey: "settingsView.light" | "settingsView.dark" | "settingsView.system";
  Icon: typeof Sun;
}[] = [
  { value: "light", labelKey: "settingsView.light", Icon: Sun },
  { value: "dark", labelKey: "settingsView.dark", Icon: Moon },
  { value: "system", labelKey: "settingsView.system", Icon: Monitor },
];

const LANGUAGE_OPTIONS: {
  value: Language;
  labelKey: "settingsView.english" | "settingsView.chinese";
}[] = [
  { value: "en", labelKey: "settingsView.english" },
  { value: "zh", labelKey: "settingsView.chinese" },
];

const STARTUP_OPTIONS: {
  value: StartupBehavior;
  labelKey:
    | "settingsView.startup.silent"
    | "settingsView.startup.silentTray"
    | "settingsView.startup.widget"
    | "settingsView.startup.manager";
}[] = [
  { value: "silent", labelKey: "settingsView.startup.silent" },
  { value: "widget", labelKey: "settingsView.startup.widget" },
  { value: "manager", labelKey: "settingsView.startup.manager" },
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="card-surface overflow-hidden rounded-[16px]">
      <div className="border-b border-line/60 px-5 py-4">
        <h2 className="font-display text-[13.5px] font-semibold tracking-[-0.01em] text-fg">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <div className="divide-y divide-line/60">{children}</div>
    </section>
  );
}

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-fg">{title}</p>
        {description ? (
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  );
}

export function SettingsView() {
  const settings = useAppStore((state) => state.settings);
  const categories = useAppStore((state) => state.categories);
  const saveSettings = useAppStore((state) => state.saveSettings);
  const setLaunchAtStartup = useAppStore((state) => state.setLaunchAtStartup);
  const exportData = useAppStore((state) => state.exportData);
  const importData = useAppStore((state) => state.importData);
  const backupDatabase = useAppStore((state) => state.backupDatabase);
  const showToast = useAppStore((state) => state.showToast);
  const { language, t } = useI18n();

  const [saving, setSaving] = useState<string | null>(null);
  const [importPath, setImportPath] = useState<string | null>(null);
  const [dbPath, setDbPath] = useState("…");

  useEffect(() => {
    let active = true;
    api
      .getDatabasePath()
      .then((path) => {
        if (active) setDbPath(path);
      })
      .catch(() => {
        if (active) setDbPath("");
      });
    return () => {
      active = false;
    };
  }, []);

  const run = async (key: string, action: () => Promise<unknown>) => {
    if (saving) return;
    setSaving(key);
    try {
      await action();
    } finally {
      setSaving(null);
    }
  };

  const changeTheme = (theme: Theme) => {
    void run("theme", () => saveSettings({ theme }));
  };

  const changeLanguage = (next: Language) => {
    if (next === settings.language) return;
    void run("language", () => saveSettings({ language: next }));
  };

  const handleExport = async () => {
    try {
      const path = await save({
        defaultPath: "daymark-export.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!path) return;
      await run("export", () => exportData(path));
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  };

  const handlePickImport = async () => {
    try {
      const path = await open({
        multiple: false,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (typeof path === "string") setImportPath(path);
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  };

  const handleImportChoice = (mode: "replace" | "merge") => {
    if (!importPath) return;
    const path = importPath;
    setImportPath(null);
    void run("import", () => importData(path, mode));
  };

  return (
    <div className="space-y-4">
      <Section
        title={t("settingsView.appearance")}
        description={t("settingsView.appearanceDescription")}
      >
        <Row
          title={t("settingsView.theme")}
          description={t("settingsView.themeDescription")}
        >
          <div className="inline-flex gap-0.5 rounded-[10px] border border-line bg-surface-muted p-1">
            {THEME_OPTIONS.map(({ value, labelKey, Icon }) => {
              const active = settings.theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  disabled={saving === "theme"}
                  onClick={() => changeTheme(value)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11.5px] font-medium transition-all duration-150",
                    "disabled:pointer-events-none disabled:opacity-60",
                    active
                      ? "bg-surface text-fg shadow-[var(--shadow-xs)]"
                      : "text-muted hover:text-fg",
                  )}
                >
                  <Icon size={13} />
                  {t(labelKey)}
                </button>
              );
            })}
          </div>
        </Row>
        <Row
          title={t("settingsView.language")}
          description={t("settingsView.languageDescription")}
        >
          <div className="inline-flex gap-0.5 rounded-[10px] border border-line bg-surface-muted p-1">
            {LANGUAGE_OPTIONS.map(({ value, labelKey }) => {
              const active = settings.language === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  disabled={saving === "language"}
                  onClick={() => changeLanguage(value)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11.5px] font-medium transition-all duration-150",
                    "disabled:pointer-events-none disabled:opacity-60",
                    active
                      ? "bg-surface text-fg shadow-[var(--shadow-xs)]"
                      : "text-muted hover:text-fg",
                  )}
                >
                  {t(labelKey)}
                </button>
              );
            })}
          </div>
        </Row>
      </Section>

      <Section
        title={t("settingsView.widget")}
        description={t("settingsView.widgetDescription")}
      >
        <Row
          title={t("settingsView.alwaysOnTop")}
          description={t("settingsView.alwaysOnTopDescription")}
        >
          <Toggle
            checked={settings.alwaysOnTop}
            disabled={saving === "alwaysOnTop"}
            label={t("settingsView.alwaysOnTop")}
            onChange={(checked) => {
              void run("alwaysOnTop", () =>
                saveSettings({ alwaysOnTop: checked }),
              );
            }}
          />
        </Row>
        <Row
          title={t("settingsView.launchAtStartup")}
          description={t("settingsView.launchAtStartupDescription")}
        >
          <Toggle
            checked={settings.launchAtStartup}
            disabled={saving === "startup"}
            label={t("settingsView.launchAtStartup")}
            onChange={(checked) => {
              void run("startup", () => setLaunchAtStartup(checked));
            }}
          />
        </Row>
      </Section>

      <Section
        title={t("settingsView.startup")}
        description={t("settingsView.startupDescription")}
      >
        <Row title={t("settingsView.startupLabel")}>
          <Select
            aria-label={t("settingsView.startupLabel")}
            className="h-8 w-60 text-[12.5px]"
            value={settings.startupBehavior}
            disabled={saving === "startupBehavior"}
            onChange={(event) => {
              const startupBehavior = event.target
                .value as StartupBehavior;
              void run("startupBehavior", () =>
                saveSettings({ startupBehavior }),
              );
            }}
          >
            {STARTUP_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(
                  option.value === "silent" && !isMacOS()
                    ? "settingsView.startup.silentTray"
                    : option.labelKey,
                )}
              </option>
            ))}
          </Select>
        </Row>
      </Section>

      <Section title={t("settingsView.defaults")}>
        <Row
          title={t("settingsView.defaultCategory")}
          description={t("settingsView.defaultCategoryDescription")}
        >
          <Select
            aria-label={t("settingsView.defaultCategory")}
            className="h-8 w-48 text-[12.5px]"
            value={settings.defaultCategoryId}
            disabled={saving === "defaultCategory"}
            onChange={(event) => {
              const categoryId = event.target.value;
              void run("defaultCategory", () =>
                saveSettings({ defaultCategoryId: categoryId }),
              );
            }}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {categoryDisplayName(category, language)}
              </option>
            ))}
          </Select>
        </Row>
      </Section>

      <Section
        title={t("settingsView.data")}
        description={t("settingsView.dataDescription")}
      >
        <Row
          title={t("settingsView.exportData")}
          description={t("settingsView.exportDescription")}
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={saving === "export"}
            onClick={() => void handleExport()}
          >
            <Download size={14} />
            {t("settingsView.export")}
          </Button>
        </Row>
        <Row
          title={t("settingsView.importData")}
          description={t("settingsView.importDescription")}
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={saving === "import"}
            onClick={() => void handlePickImport()}
          >
            <Upload size={14} />
            {t("settingsView.import")}
          </Button>
        </Row>
        <Row
          title={t("settingsView.backup")}
          description={t("settingsView.backupDescription")}
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={saving === "backup"}
            onClick={() => void run("backup", () => backupDatabase())}
          >
            <Database size={14} />
            {t("settingsView.backupNow")}
          </Button>
        </Row>
        <div className="px-5 py-4">
          <p className="eyebrow">{t("settingsView.databaseFile")}</p>
          <div className="mt-2 break-all rounded-[10px] border border-line bg-surface-muted/70 px-3 py-2 font-mono text-[11px] leading-relaxed text-muted">
            {dbPath || t("common.unavailable")}
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            {t("settingsView.dataFootnote")}
          </p>
        </div>
      </Section>

      <Section title={t("settingsView.about")}>
        <div className="px-5 py-4">
          <p className="text-[12.5px] leading-relaxed text-fg">
            {t("settingsView.aboutText")}
          </p>
        </div>
      </Section>

      <Dialog
        open={importPath !== null}
        onClose={() => setImportPath(null)}
        title={t("settingsView.importDialogTitle")}
        description={t("settingsView.importDialogDescription")}
        className="max-w-[460px]"
        footer={
          <Button
            variant="ghost"
            onClick={() => setImportPath(null)}
            disabled={saving === "import"}
          >
            {t("common.cancel")}
          </Button>
        }
      >
        {importPath ? (
          <p className="mb-3 break-all rounded-lg border border-line bg-surface-muted px-3 py-2 font-mono text-[11px] text-muted">
            {importPath}
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={saving === "import"}
            onClick={() => handleImportChoice("replace")}
            className="rounded-[12px] border border-danger/25 bg-danger-soft/50 px-3.5 py-3 text-left transition-all duration-150 hover:border-danger/40 hover:bg-danger-soft disabled:pointer-events-none disabled:opacity-60"
          >
            <span className="block text-[13px] font-medium text-danger">
              {t("settingsView.replaceAll")}
            </span>
            <span className="mt-1 block text-[11.5px] leading-relaxed text-muted">
              {t("settingsView.replaceAllDescription")}
            </span>
          </button>
          <button
            type="button"
            disabled={saving === "import"}
            onClick={() => handleImportChoice("merge")}
            className="rounded-[12px] border border-line/80 bg-surface px-3.5 py-3 text-left transition-all duration-150 hover:border-line-strong hover:bg-surface-muted/60 disabled:pointer-events-none disabled:opacity-60"
          >
            <span className="block text-[13px] font-medium text-fg">
              {t("settingsView.merge")}
            </span>
            <span className="mt-1 block text-[11.5px] leading-relaxed text-muted">
              {t("settingsView.mergeDescription")}
            </span>
          </button>
        </div>
      </Dialog>
    </div>
  );
}
