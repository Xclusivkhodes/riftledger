import { Moon, Sun, Monitor } from "lucide-react";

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
      <div className="top-nav-inner">
        <div className="brand-group">
          <div className="wordmark">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M2.5 2.5V15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
              <path d="M7.5 2.5V15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
              <path d="M2.5 9H7.5" stroke="var(--fearless)" strokeWidth="1.6" />
              <path d="M15.5 2.5L11 15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
            </svg>
            <span className="wordmark-text">Riftledger</span>
          </div>
          <span className="brand-divider" aria-hidden="true" />
          <span className="brand-meta">
            {isCustomImport ? "Custom" : "Leaguepedia"} · {matchCount}G · {patchVersion}
          </span>
        </div>

        <nav className="nav-tabs" aria-label="Primary navigation">
          <button
            type="button"
            className={"nav-tab" + (activeView === "draft" ? " active" : "")}
            onClick={() => onChangeView("draft")}
          >
            Draft Room
          </button>
          <button
            type="button"
            className={"nav-tab" + (activeView === "scouting" ? " active" : "")}
            onClick={() => onChangeView("scouting")}
          >
            Macro Scouting
          </button>
          <button
            type="button"
            className={"nav-tab" + (activeView === "series" ? " active" : "")}
            onClick={() => onChangeView("series")}
          >
            Series &amp; Data
          </button>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="theme-btn"
            onClick={onCycleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            data-testid="theme-toggle"
          >
            {themePref === "system" ? (
              <Monitor size={13} />
            ) : themePref === "dark" ? (
              <Moon size={13} />
            ) : (
              <Sun size={13} />
            )}
            <span style={{ textTransform: "capitalize" }}>{themePref}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
