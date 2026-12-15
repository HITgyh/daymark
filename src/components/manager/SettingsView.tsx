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
import { useAppStore } from "@/stores/appStore";
import { cn, errorMessage } from "@/lib/utils";
import type { Theme } from "@/types";

const THEME_OPTIONS: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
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
        if (active) setDbPath("Unavailable");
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
        title="Appearance"
        description="Choose a theme. System follows your Windows setting."
      >
        <Row
          title="Theme"
          description="Applies to both the widget and the manager."
        >
          <div className="inline-flex gap-0.5 rounded-[10px] border border-line bg-surface-muted p-1">
            {THEME_OPTIONS.map(({ value, label, Icon }) => {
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
                  {label}
                </button>
              );
            })}
          </div>
        </Row>
      </Section>

      <Section
        title="Widget"
        description="How the floating widget behaves on your desktop."
      >
        <Row
          title="Always on top"
          description="Keep the widget above other windows."
        >
          <Toggle
            checked={settings.alwaysOnTop}
            disabled={saving === "alwaysOnTop"}
            label="Always on top"
            onChange={(checked) => {
              void run("alwaysOnTop", () =>
                saveSettings({ alwaysOnTop: checked }),
              );
            }}
          />
        </Row>
        <Row
          title="Launch at startup"
          description="Start Daymark when you sign in to Windows."
        >
          <Toggle
            checked={settings.launchAtStartup}
            disabled={saving === "startup"}
            label="Launch at startup"
            onChange={(checked) => {
              void run("startup", () => setLaunchAtStartup(checked));
            }}
          />
        </Row>
      </Section>

      <Section title="Defaults">
        <Row
          title="Default category"
          description="New tasks and quick adds start in this category."
        >
          <Select
            aria-label="Default category"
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
                {category.name}
              </option>
            ))}
          </Select>
        </Row>
      </Section>

      <Section
        title="Data"
        description="Everything stays on this PC."
      >
        <Row
          title="Export data"
          description="Save tasks and categories as a JSON file."
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={saving === "export"}
            onClick={() => void handleExport()}
          >
            <Download size={14} />
            Export
          </Button>
        </Row>
        <Row
          title="Import data"
          description="Bring in data from a Daymark JSON export."
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={saving === "import"}
            onClick={() => void handlePickImport()}
          >
            <Upload size={14} />
            Import
          </Button>
        </Row>
        <Row
          title="Back up database"
          description="Copy the local SQLite database right now."
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={saving === "backup"}
            onClick={() => void run("backup", () => backupDatabase())}
          >
            <Database size={14} />
            Back up now
          </Button>
        </Row>
        <div className="px-5 py-4">
          <p className="eyebrow">Database file</p>
          <div className="mt-2 break-all rounded-[10px] border border-line bg-surface-muted/70 px-3 py-2 font-mono text-[11px] leading-relaxed text-muted">
            {dbPath}
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            Imports are validated first and automatically create a database
            backup before anything changes. Data never leaves this computer.
          </p>
        </div>
      </Section>

      <Section title="About">
        <div className="px-5 py-4">
          <p className="text-[12.5px] leading-relaxed text-fg">
            Daymark 0.1.0 — A local-first desktop todo widget for Windows 11.
          </p>
        </div>
      </Section>

      <Dialog
        open={importPath !== null}
        onClose={() => setImportPath(null)}
        title="Import data"
        description="Choose how to bring in this file. A database backup is created automatically first."
        className="max-w-[460px]"
        footer={
          <Button
            variant="ghost"
            onClick={() => setImportPath(null)}
            disabled={saving === "import"}
          >
            Cancel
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
              Replace all data
            </span>
            <span className="mt-1 block text-[11.5px] leading-relaxed text-muted">
              Deletes the current categories, tasks, and series, then imports
              this file.
            </span>
          </button>
          <button
            type="button"
            disabled={saving === "import"}
            onClick={() => handleImportChoice("merge")}
            className="rounded-[12px] border border-line/80 bg-surface px-3.5 py-3 text-left transition-all duration-150 hover:border-line-strong hover:bg-surface-muted/60 disabled:pointer-events-none disabled:opacity-60"
          >
            <span className="block text-[13px] font-medium text-fg">
              Merge into current data
            </span>
            <span className="mt-1 block text-[11.5px] leading-relaxed text-muted">
              Keeps existing data. Conflicts may abort the import; everything
              rolls back.
            </span>
          </button>
        </div>
      </Dialog>
    </div>
  );
}
