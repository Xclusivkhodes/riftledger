import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import {
  Champion,
  DraftFormat,
  DraftSeries,
  FearlessMode,
  ROLES,
  Role,
  Side,
  TeamMacroProfile,
} from "../types/domain";
import {
  DRAFT_SEQUENCE,
  analyzeComposition,
  canSelectChampion,
  generateDraftPlan,
  getFearlessLockouts,
  getRoleLockoutPressure,
  getSeriesScore,
  getStepRecommendations,
  getUsedInCurrentGame,
} from "../engine/fearlessEngine";
import { ChampionAvatar } from "./ChampionAvatar";
import { MenuSelect } from "./MenuSelect";

interface DraftRoomProps {
  series: DraftSeries;
  availableTeams: string[];
  champions: Champion[];
  champById: Map<string, Champion>;
  blueProfile: TeamMacroProfile;
  redProfile: TeamMacroProfile;
  onSelectChampion: (championId: string) => void;
  onUndo: () => void;
  onAutoDraftRemaining: () => void;
  onResetGame: () => void;
  onRecordWinner: (winner: Side) => void;
  onChangeGame: (gameIndex: number) => void;
  onSwapCurrentSides: () => void;
  onUpdateSeriesSettings: (patch: {
    teamA?: string;
    teamB?: string;
    format?: DraftFormat;
    fearlessMode?: FearlessMode;
  }) => void;
  onInspectTeam: (teamName: string) => void;
}

const FEARLESS_OPTIONS = [
  { value: "hard", label: "Hard Fearless", meta: "Global lock" },
  { value: "soft", label: "Soft Fearless", meta: "Team-only" },
  { value: "standard", label: "Standard Draft", meta: "No carry-over" },
];

export function DraftRoom({
  series,
  availableTeams,
  champions,
  champById,
  blueProfile,
  redProfile,
  onSelectChampion,
  onUndo,
  onAutoDraftRemaining,
  onResetGame,
  onRecordWinner,
  onChangeGame,
  onSwapCurrentSides,
  onUpdateSeriesSettings,
  onInspectTeam,
}: DraftRoomProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "All">("All");
  const [poolFilter, setPoolFilter] = useState<"all" | "available" | "locked">("all");
  const [selectedChampId, setSelectedChampId] = useState<string | null>(null);
  const [planExpanded, setPlanExpanded] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const game = series.games[series.activeGameIndex]!;
  const currentStep = DRAFT_SEQUENCE[game.currentStepIndex] ?? null;
  const isDraftComplete = currentStep === null;
  const score = useMemo(() => getSeriesScore(series), [series]);

  const teamOptions = useMemo(
    () => availableTeams.map((t) => ({ value: t, label: t })),
    [availableTeams]
  );

  const actingTeam = currentStep
    ? currentStep.side === "blue"
      ? game.blueTeam
      : game.redTeam
    : undefined;

  const lockouts = useMemo(
    () => getFearlessLockouts(series, series.activeGameIndex, actingTeam),
    [series, actingTeam]
  );
  const allGameLockouts = useMemo(
    () => getFearlessLockouts(series, series.activeGameIndex),
    [series]
  );
  const usedInGame = useMemo(() => getUsedInCurrentGame(game), [game]);

  const blueComp = useMemo(
    () => analyzeComposition(game.bluePicks, champById),
    [game.bluePicks, champById]
  );
  const redComp = useMemo(
    () => analyzeComposition(game.redPicks, champById),
    [game.redPicks, champById]
  );

  const draftPlan = useMemo(
    () =>
      generateDraftPlan(
        series,
        series.activeGameIndex,
        "blue",
        blueProfile,
        redProfile,
        champById
      ),
    [series, blueProfile, redProfile, champById]
  );

  const recommendations = useMemo(
    () =>
      getStepRecommendations(
        series,
        series.activeGameIndex,
        champions,
        champById,
        blueProfile,
        redProfile
      ),
    [series, champions, champById, blueProfile, redProfile]
  );

  const rolePressure = useMemo(
    () => getRoleLockoutPressure(allGameLockouts, champions),
    [allGameLockouts, champions]
  );

  const filteredChampions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return champions.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !c.roles.some((r) => r.toLowerCase().includes(q))) {
        return false;
      }
      if (roleFilter !== "All" && !c.roles.includes(roleFilter)) {
        return false;
      }
      const isLocked = lockouts.has(c.id);
      const isUsed = usedInGame.has(c.id);
      if (poolFilter === "available" && (isLocked || isUsed)) return false;
      if (poolFilter === "locked" && !isLocked) return false;
      return true;
    });
  }, [champions, search, roleFilter, poolFilter, lockouts, usedInGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape") {
        setSelectedChampId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLockIn = () => {
    if (!selectedChampId) return;
    const check = canSelectChampion(series, series.activeGameIndex, selectedChampId);
    if (!check.allowed) return;
    onSelectChampion(selectedChampId);
    setSelectedChampId(null);
  };

  const selectedChamp = selectedChampId ? champById.get(selectedChampId) : null;

  const briefPreviewNames = draftPlan.priorityBans
    .slice(0, 3)
    .map((b) => champById.get(b.championId)?.name)
    .filter(Boolean)
    .join(", ");

  const renderSideColumn = (side: Side) => {
    const isBlue = side === "blue";
    const teamName = isBlue ? game.blueTeam : game.redTeam;
    const profile = isBlue ? blueProfile : redProfile;
    const bans = isBlue ? game.blueBans : game.redBans;
    const picks = isBlue ? game.bluePicks : game.redPicks;
    const comp = isBlue ? blueComp : redComp;
    const totalDmg = Math.max(comp.adCount + comp.apCount + comp.mixedCount, 1);

    return (
      <section className={"side-col " + side} aria-label={(isBlue ? "Blue" : "Red") + " side draft"}>
        <div className="side-col-head">
          <div style={{ minWidth: 0 }}>
            <button
              type="button"
              className="side-team-btn"
              onClick={() => onInspectTeam(teamName)}
              title={"Open Macro Scouting for " + teamName}
            >
              {teamName}
            </button>
            <div className="side-meta tabular">
              {isBlue ? "Blue" : "Red"} · {isBlue ? profile.blueWinRate : profile.redWinRate}% WR ({profile.games}G)
            </div>
          </div>
          {game.winner === side && <span className="win-flag">WIN</span>}
        </div>

        <div className="bans-block">
          <div className="bans-row" aria-label={(isBlue ? "Blue" : "Red") + " bans"}>
            {bans.map((cid, idx) => {
              const champ = cid ? champById.get(cid) : undefined;
              const isTurn =
                currentStep?.action === "ban" &&
                currentStep.side === side &&
                currentStep.slotIndex === idx;
              return (
                <div
                  key={idx}
                  className={
                    "ban-slot" +
                    (champ ? " filled" : "") +
                    (isTurn ? (isBlue ? " active-turn-blue" : " active-turn-red") : "")
                  }
                  title={champ ? "Banned: " + champ.name : "Ban " + (idx + 1)}
                >
                  {champ ? (
                    <>
                      <img src={champ.iconUrl} alt={champ.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      <div className="ban-slash" />
                    </>
                  ) : (
                    <span>{isBlue ? "B" : "R"}{idx + 1}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="picks-ledger">
          {picks.map((cid, idx) => {
            const champ = cid ? champById.get(cid) : undefined;
            const isTurn =
              currentStep?.action === "pick" &&
              currentStep.side === side &&
              currentStep.slotIndex === idx;
            const slotCode = (isBlue ? "B" : "R") + (idx + 1);
            return (
              <div
                key={idx}
                className={
                  "pick-row" +
                  (isTurn ? (isBlue ? " active-turn-blue" : " active-turn-red") : "")
                }
                data-testid={side + "-pick-" + idx}
              >
                <span className="pick-code">{slotCode}</span>
                {champ ? (
                  <ChampionAvatar champion={champ} size={40} />
                ) : (
                  <div className="pick-empty-box" aria-hidden="true" />
                )}
                <div className="pick-info">
                  <div className={"pick-name" + (!champ ? " empty" : "")}>
                    {champ ? champ.name : isTurn ? "Selecting…" : ROLES[idx]}
                  </div>
                  <div className="pick-sub">
                    {champ ? champ.roles[0] + " · " + champ.damageType : isTurn ? ROLES[idx] : "Open"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="comp-footer">
          <div className="comp-footer-row">
            <span>Damage</span>
            <span className="mono">
              {comp.adCount} AD · {comp.apCount} AP · {comp.mixedCount} Mix
            </span>
          </div>
          <div className="damage-bar" aria-label="Damage profile bar">
            <div className="damage-ad" style={{ width: (comp.adCount / totalDmg) * 100 + "%" }} />
            <div className="damage-ap" style={{ width: (comp.apCount / totalDmg) * 100 + "%" }} />
            <div className="damage-mixed" style={{ width: (comp.mixedCount / totalDmg) * 100 + "%" }} />
          </div>
          {comp.warnings.map((w, i) => (
            <div key={i} className="comp-warning">
              {w}
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div>
      {/* Matchup Control Strip */}
      <div className="matchup-strip">
        <div className="matchup-primary-row">
          <div className="matchup-teams">
            <MenuSelect
              ariaLabel="Team A"
              value={series.teamA}
              options={teamOptions}
              onChange={(val) => onUpdateSeriesSettings({ teamA: val })}
              searchable
              dot="blue"
              variant="inline"
              testId="team-a-select"
            />

            <span className="score-readout" data-testid="series-score">
              <span>{score.teamA}</span>
              <span style={{ color: "var(--text-muted)" }}>:</span>
              <span>{score.teamB}</span>
            </span>

            <MenuSelect
              ariaLabel="Team B"
              value={series.teamB}
              options={teamOptions}
              onChange={(val) => onUpdateSeriesSettings({ teamB: val })}
              searchable
              dot="red"
              variant="inline"
              testId="team-b-select"
            />
          </div>

          <div className="matchup-desktop-settings">
            <span className="control-sep" aria-hidden="true" />

            <div className="seg-control" role="group" aria-label="Series format">
              {(["Bo3", "Bo5"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={"seg-btn" + (series.format === fmt ? " active" : "")}
                  onClick={() => onUpdateSeriesSettings({ format: fmt })}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <MenuSelect
              ariaLabel="Fearless Draft mode"
              value={series.fearlessMode}
              options={FEARLESS_OPTIONS}
              onChange={(val) =>
                onUpdateSeriesSettings({ fearlessMode: val as FearlessMode })
              }
              testId="fearless-mode-select"
            />

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onSwapCurrentSides}
              title="Swap Blue and Red sides for the current game"
            >
              <ArrowLeftRight size={13} />
              Swap
            </button>
          </div>

          <div className="matchup-right-cluster">
            <div className="game-tabs" role="tablist" aria-label="Series games">
              {series.games.map((g, idx) => (
                <button
                  key={g.gameNumber}
                  type="button"
                  role="tab"
                  aria-selected={idx === series.activeGameIndex}
                  className={"game-tab" + (idx === series.activeGameIndex ? " active" : "")}
                  onClick={() => onChangeGame(idx)}
                  data-testid={"game-tab-" + g.gameNumber}
                >
                  G{g.gameNumber}
                  {g.winner && <Check size={11} />}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={"btn btn-ghost btn-sm mobile-settings-btn" + (mobileSettingsOpen ? " active" : "")}
              onClick={() => setMobileSettingsOpen((v) => !v)}
              aria-label="Toggle match settings"
              aria-expanded={mobileSettingsOpen}
            >
              <SlidersHorizontal size={14} />
            </button>
          </div>
        </div>

        {mobileSettingsOpen && (
          <div className="mobile-settings-drawer">
            <div className="seg-control" role="group" aria-label="Series format">
              {(["Bo3", "Bo5"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={"seg-btn" + (series.format === fmt ? " active" : "")}
                  onClick={() => onUpdateSeriesSettings({ format: fmt })}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <MenuSelect
              ariaLabel="Fearless Draft mode"
              value={series.fearlessMode}
              options={FEARLESS_OPTIONS}
              onChange={(val) =>
                onUpdateSeriesSettings({ fearlessMode: val as FearlessMode })
              }
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onSwapCurrentSides}
            >
              <ArrowLeftRight size={13} />
              Swap sides
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Coach's Brief — collapsed by default so Draft Desk owns the viewport */}
      <section className="coach-brief" aria-label="Pre-game Draft Plan">
        <div className="coach-brief-head">
          <div className="coach-brief-title">
            <span>Game {game.gameNumber} Brief</span>
            {!planExpanded && briefPreviewNames && (
              <span className="brief-inline-preview">
                Target bans: {briefPreviewNames}
              </span>
            )}
            <span className="fearless-counter" data-testid="fearless-count-badge">
              <span className="side-dot fearless" aria-hidden="true" />
              {allGameLockouts.size} locked
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setPlanExpanded((v) => !v)}
          >
            {planExpanded ? (
              <>
                Hide <ChevronUp size={14} />
              </>
            ) : (
              <>
                Brief <ChevronDown size={14} />
              </>
            )}
          </button>
        </div>

        {planExpanded && (
          <div className="brief-columns">
            <div className="brief-col">
              <div className="section-kicker">Target bans vs {draftPlan.opponentTeam}</div>
              <div className="target-ban-list">
                {draftPlan.priorityBans.length > 0 ? (
                  draftPlan.priorityBans.map((b) => {
                    const champ = champById.get(b.championId);
                    if (!champ) return null;
                    return (
                      <div key={b.championId} className="target-ban-row">
                        <ChampionAvatar champion={champ} size={24} />
                        <strong>{champ.name}</strong>
                        <span className="target-ban-reason">{b.reason}</span>
                      </div>
                    );
                  })
                ) : (
                  <span className="target-ban-reason">
                    Top opponent comfort picks are already banned or Fearless-locked.
                  </span>
                )}
              </div>
            </div>

            <div className="brief-col">
              <div className="section-kicker">Macro counter-plan</div>
              <ul className="brief-bullets">
                {draftPlan.macroDirectives.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>

            <div className="brief-col">
              <div className="section-kicker">Fearless series state</div>
              <p className="brief-prose">{draftPlan.fearlessSummary}</p>
              {draftPlan.pinchTargetRole && (
                <div className="brief-pinch-note tabular">
                  <span className="side-dot fearless" aria-hidden="true" />
                  <span>
                    Pinch target: <strong>{draftPlan.pinchTargetRole.role}</strong> ({draftPlan.pinchTargetRole.topTwoShare}% top-2 share)
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Mobile Compact Draft Strip — keeps Champion Pool above the fold on 390px */}
      <div className="mobile-draft-strip" aria-label="Compact draft summary">
        <div className="mobile-side-mini blue">
          <span className="mobile-side-name">{game.blueTeam}</span>
          <div className="mobile-mini-slots">
            {game.bluePicks.map((cid, i) => {
              const c = cid ? champById.get(cid) : undefined;
              return (
                <span key={i} className={"mobile-mini-slot" + (c ? " filled" : "")}>
                  {c ? <img src={c.iconUrl} alt={c.name} /> : i + 1}
                </span>
              );
            })}
          </div>
        </div>
        <div className="mobile-side-mini red">
          <span className="mobile-side-name">{game.redTeam}</span>
          <div className="mobile-mini-slots">
            {game.redPicks.map((cid, i) => {
              const c = cid ? champById.get(cid) : undefined;
              return (
                <span key={i} className={"mobile-mini-slot" + (c ? " filled" : "")}>
                  {c ? <img src={c.iconUrl} alt={c.name} /> : i + 1}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 3-Column Architectural Draft Desk */}
      <div className="draft-desk">
        {renderSideColumn("blue")}

        <section className="center-col" aria-label="Champion selection and recommendations">
          <div className="turn-bar">
            <div className="turn-heading-wrap">
              {currentStep ? (
                <>
                  <span className={"step-code " + currentStep.side}>
                    {String(currentStep.index + 1).padStart(2, "0")}/20
                  </span>
                  <h1 className="turn-title" data-testid="active-turn-label">
                    {currentStep.label} — {actingTeam}
                  </h1>
                </>
              ) : (
                <>
                  <span className="step-code complete">20/20</span>
                  <h1 className="turn-title" data-testid="active-turn-label">
                    Game {game.gameNumber} Complete
                  </h1>
                </>
              )}
            </div>

            <div className="turn-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onUndo}
                disabled={game.currentStepIndex === 0}
                title="Undo last ban or pick"
              >
                <Undo2 size={14} /> <span className="hide-xs">Undo</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onAutoDraftRemaining}
                disabled={isDraftComplete}
                data-testid="auto-draft-btn"
                title="Fill remaining draft steps using tactical recommendations"
              >
                Auto-Draft
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onResetGame}
                disabled={game.currentStepIndex === 0}
                title="Reset current game"
              >
                <RotateCcw size={14} /> <span className="hide-xs">Reset</span>
              </button>
            </div>
          </div>

          {isDraftComplete ? (
            <div className="winner-strip">
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>
                  Record Game {game.gameNumber} winner
                </div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>
                  Locks all 10 picked champions into the Fearless Ledger and opens Game {game.gameNumber + 1}.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-blue"
                  onClick={() => onRecordWinner("blue")}
                  data-testid="record-blue-win"
                >
                  {game.blueTeam} Won (Blue)
                </button>
                <button
                  type="button"
                  className="btn btn-red"
                  onClick={() => onRecordWinner("red")}
                  data-testid="record-red-win"
                >
                  {game.redTeam} Won (Red)
                </button>
              </div>
            </div>
          ) : (
            recommendations.length > 0 && (
              <div className="recs-section">
                <div className="recs-grid">
                  {recommendations.map((rec) => {
                    const champ = champById.get(rec.championId);
                    if (!champ) return null;
                    return (
                      <button
                        key={rec.championId}
                        type="button"
                        className="rec-card"
                        onClick={() => {
                          onSelectChampion(rec.championId);
                          setSelectedChampId(null);
                        }}
                      >
                        <ChampionAvatar champion={champ} size={34} />
                        <div className="rec-body">
                          <div className="rec-name">{champ.name}</div>
                          <div className="rec-reason">{rec.reason}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {/* Pool Filter Toolbar */}
          <div className="pool-toolbar">
            <div className="search-wrap">
              <Search size={14} className="search-icon" />
              <input
                ref={searchRef}
                type="search"
                className="search-input"
                placeholder="Search champions ( / )"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search champions"
              />
            </div>

            <div className="role-tabs" role="group" aria-label="Role filter">
              {(["All", ...ROLES] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  className={"role-tab" + (roleFilter === role ? " active" : "")}
                  onClick={() => setRoleFilter(role)}
                >
                  {role}
                </button>
              ))}
            </div>

            <div className="seg-control" role="group" aria-label="Pool availability filter">
              <button
                type="button"
                className={"seg-btn" + (poolFilter === "all" ? " active" : "")}
                onClick={() => setPoolFilter("all")}
              >
                All
              </button>
              <button
                type="button"
                className={"seg-btn" + (poolFilter === "available" ? " active" : "")}
                onClick={() => setPoolFilter("available")}
              >
                Open
              </button>
              <button
                type="button"
                className={"seg-btn" + (poolFilter === "locked" ? " active" : "")}
                onClick={() => setPoolFilter("locked")}
              >
                Locked{lockouts.size > 0 ? " (" + lockouts.size + ")" : ""}
              </button>
            </div>
          </div>

          {/* Portrait-First Champion Grid */}
          {filteredChampions.length === 0 ? (
            <div className="state-box" data-testid="empty-pool-state">
              <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 15 }}>
                No champions match your filters
              </div>
              <div style={{ fontSize: 13.5 }}>
                Clear the search query or switch back to All roles.
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSearch("");
                  setRoleFilter("All");
                  setPoolFilter("all");
                }}
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="champ-grid" data-testid="champion-grid">
              {filteredChampions.map((champ) => {
                const lock = lockouts.get(champ.id);
                const isUsed = usedInGame.has(champ.id);
                const check = canSelectChampion(series, series.activeGameIndex, champ.id);
                const isSelected = selectedChampId === champ.id;

                return (
                  <button
                    key={champ.id}
                    type="button"
                    disabled={!check.allowed}
                    className={
                      "champ-tile" +
                      (isSelected ? " selected" : "") +
                      (lock ? " fearless-locked" : "") +
                      (isUsed ? " used-game" : "")
                    }
                    onClick={() => setSelectedChampId(champ.id)}
                    onDoubleClick={() => {
                      if (check.allowed) {
                        onSelectChampion(champ.id);
                        setSelectedChampId(null);
                      }
                    }}
                    title={
                      lock
                        ? champ.name + " — Fearless Locked (Game " + lock.gameNumber + ", " + lock.pickedByTeam + ")"
                        : champ.name + " — " + champ.roles.join("/") + " · " + champ.damageType
                    }
                  >
                    <div className="champ-portrait-frame">
                      <img src={champ.iconUrl} alt={champ.name} loading="lazy" />
                      {lock ? (
                        <span className="champ-stamp locked">LOCKED G{lock.gameNumber}</span>
                      ) : isUsed ? (
                        <span className="champ-stamp used">IN DRAFT</span>
                      ) : null}
                    </div>
                    <span className="champ-tile-name">{champ.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Action Footer */}
          <div className="action-footer">
            <div className="selection-summary">
              {selectedChamp ? (
                <>
                  <strong>{selectedChamp.name}</strong>{" "}
                  <span style={{ color: "var(--text-secondary)" }}>
                    · {selectedChamp.roles.join(" / ")} · {selectedChamp.damageType}
                  </span>
                </>
              ) : (
                "Select a portrait or click a suggestion above."
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!selectedChampId || isDraftComplete}
              onClick={handleLockIn}
              data-testid="lock-in-btn"
            >
              {currentStep?.action === "ban" ? "Lock In Ban" : "Lock In Pick"}
            </button>
          </div>
        </section>

        {renderSideColumn("red")}
      </div>

      {/* Fearless Lockout Ledger */}
      <section className="section-block" aria-label="Fearless Draft Lockout Ledger">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              Fearless Lockout Ledger — Entering Game {game.gameNumber}
            </h2>
            <div className="section-sub">
              {series.fearlessMode === "hard"
                ? "Hard Fearless: every champion picked in earlier games is globally burned for both teams."
                : series.fearlessMode === "soft"
                ? "Soft Fearless: teams cannot repeat champions they picked earlier in the series."
                : "Standard Draft: no cross-game lockouts."}
            </div>
          </div>
          <span className="mono" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {allGameLockouts.size} / {champions.length} burned
          </span>
        </div>

        <div className="pressure-ledger">
          {rolePressure.map((rp) => {
            const pct = Math.min(100, Math.round((rp.lockedCount / rp.metaPoolSize) * 100));
            return (
              <div key={rp.role} className="pressure-col">
                <div className="pressure-top">
                  <strong>{rp.role}</strong>
                  <span className="mono" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                    {rp.lockedCount} locked
                  </span>
                </div>
                <div className="pressure-track">
                  <div className="pressure-fill" style={{ width: pct + "%" }} />
                </div>
                <div className="burned-list">
                  {rp.lockedIds.length === 0 ? (
                    <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Pool intact</span>
                  ) : (
                    rp.lockedIds.map((id) => {
                      const c = champById.get(id);
                      const entry = allGameLockouts.get(id);
                      if (!c || !entry) return null;
                      return (
                        <div key={id} className="burned-item">
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                            <ChampionAvatar champion={c} size={22} />
                            <span>{c.name}</span>
                          </span>
                          <span className="mono burned-game-tag">
                            G{entry.gameNumber}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
