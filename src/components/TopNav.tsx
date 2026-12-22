import { BarChart3, Database, Moon, Shield, Sun, Monitor } from "lucide-react";

export type AppView = "draft" | "scouting" | "series";
export type ThemePreference = "system" | "light" | "dark";

interface TopNavProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  themePref: ThemePreference;
  resolvedTheme: "light" | "dark";
  onCycleTheme: () => void;
  matchCount: number;
  patchVersion: string;
  isCustomImport?: boolean;
}

export function TopNav({
  activeView,
  onChangeView,
  themePref,
  resolvedTheme,
  onCycleTheme,
  matchCount,
  patchVersion,
  isCustomImport,
}: TopNavProps) {
  const themeLabel =
    themePref === "system"
      ? "Theme: System (" + resolvedTheme + ")"
      : "Theme: " + (themePref === "dark" ? "Dark" : "Light");

  return (
    <header className="top-nav">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M3.5 5h7.2c2.5 0 4.1 1.4 4.1 3.7 0 1.6-.8 2.8-2.2 3.3L15.2 19h-3.4l-2.2-6.2H6.8V19H3.5V5zm3.3 5.2h3.4c.9 0 1.4-.5 1.4-1.4s-.5-1.3-1.4-1.3H6.8v2.7z" fill="currentColor" />
            <rect x="17" y="5" width="4.5" height="14" rx="1.2" fill="#3b82f6" />
          </svg>
        </div>
        <span className="brand-name">Riftledger</span>
        <span className="brand-tag tabular">
          {isCustomImport ? "Custom Import" : "Pro Data"} · {matchCount}G · {patchVersion}
        </span>
      </div>

      <nav className="nav-tabs" aria-label="Primary navigation">
        <button
          type="button"
          className={"nav-tab" + (activeView === "draft" ? " active" : "")}
          onClick={() => onChangeView("draft")}
        >
          <Shield size={14} />
          Draft Room
        </button>
        <button
          type="button"
          className={"nav-tab" + (activeView === "scouting" ? " active" : "")}
          onClick={() => onChangeView("scouting")}
        >
          <BarChart3 size={14} />
          Macro Scouting
        </button>
        <button
          type="button"
          className={"nav-tab" + (activeView === "series" ? " active" : "")}
          onClick={() => onChangeView("series")}
        >
          <Database size={14} />
          Series &amp; Data
        </button>
      </nav>

      <div className="nav-actions">
        <button
          type="button"
          className="btn btn-sm"
          onClick={onCycleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          data-testid="theme-toggle"
        >
          {themePref === "system" ? (
            <Monitor size={14} />
          ) : themePref === "dark" ? (
            <Moon size={14} />
          ) : (
            <Sun size={14} />
          )}
          <span style={{ textTransform: "capitalize" }}>{themePref}</span>
        </button>
      </div>
    </header>
  );
}
