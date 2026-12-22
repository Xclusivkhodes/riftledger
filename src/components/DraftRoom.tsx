import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  Undo2,
  Zap,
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
  const [planExpanded, setPlanExpanded] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);

  const game = series.games[series.activeGameIndex]!;
  const currentStep = DRAFT_SEQUENCE[game.currentStepIndex] ?? null;
  const isDraftComplete = currentStep === null;
  const score = useMemo(() => getSeriesScore(series), [series]);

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

  const renderSidePanel = (side: Side) => {
    const isBlue = side === "blue";
    const teamName = isBlue ? game.blueTeam : game.redTeam;
    const profile = isBlue ? blueProfile : redProfile;
    const bans = isBlue ? game.blueBans : game.redBans;
    const picks = isBlue ? game.bluePicks : game.redPicks;
    const comp = isBlue ? blueComp : redComp;
    const totalDmg = Math.max(comp.adCount + comp.apCount + comp.mixedCount, 1);

    return (
      <section className="panel side-column" aria-label={(isBlue ? "Blue" : "Red") + " side draft"}>
        <div className={"side-header " + side}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span className={"badge " + (isBlue ? "badge-blue" : "badge-red")}>
                {isBlue ? "BLUE" : "RED"}
              </span>
              <button
                type="button"
                onClick={() => onInspectTeam(teamName)}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: "var(--text-primary)",
                  textAlign: "left",
                }}
                title={"Open Macro Scouting for " + teamName}
              >
                {teamName}
              </button>
            </div>
            <div className="panel-subtitle tabular" style={{ marginTop: 2 }}>
              {isBlue ? profile.blueWinRate : profile.redWinRate}% {isBlue ? "Blue" : "Red"} WR ·{" "}
              {profile.games}G scouted
            </div>
          </div>
          {game.winner === side && (
            <span className="badge badge-success">
              <Trophy size={11} /> Win
            </span>
          )}
        </div>

        <div>
          <div
            style={{
              padding: "0 12px",
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            Bans
          </div>
          <div className="bans-row">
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
                    "ban-slot" + (champ ? " filled" : "") + (isTurn ? " active-turn" : "")
                  }
                  title={champ ? "Banned: " + champ.name : "Ban " + (idx + 1)}
                >
                  {champ ? (
                    <>
                      <ChampionAvatar champion={champ} size={42} />
                      <div className="ban-slash" />
                    </>
                  ) : (
                    <span className="tabular">B{idx + 1}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="picks-list">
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
                  "pick-slot" +
                  (isTurn ? (isBlue ? " active-turn-blue" : " active-turn-red") : "")
                }
                data-testid={side + "-pick-" + idx}
              >
                {champ ? (
                  <ChampionAvatar champion={champ} size={36} />
                ) : (
                  <div
                    className="champ-avatar tabular"
                    style={{ width: 36, height: 36, fontSize: 11 }}
                  >
                    {slotCode}
                  </div>
                )}
                <div className="pick-slot-meta">
                  <div className="pick-slot-name">
                    {champ ? champ.name : isTurn ? "Selecting " + slotCode + "..." : "Open Slot"}
                  </div>
                  <div className="pick-slot-sub">
                    {champ ? (
                      <>
                        <span>{champ.roles.join(" / ")}</span>
                        <span>·</span>
                        <span>{champ.damageType}</span>
                      </>
                    ) : (
                      <span>{ROLES[idx]}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="comp-telemetry">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
            <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>Damage Profile</span>
            <span className="tabular" style={{ color: "var(--text-secondary)" }}>
              {comp.adCount} AD · {comp.apCount} AP · {comp.mixedCount} Mix
            </span>
          </div>
          <div className="damage-bar" aria-label="Damage profile bar">
            <div className="damage-ad" style={{ width: (comp.adCount / totalDmg) * 100 + "%" }} />
            <div className="damage-ap" style={{ width: (comp.apCount / totalDmg) * 100 + "%" }} />
            <div
              className="damage-mixed"
              style={{ width: (comp.mixedCount / totalDmg) * 100 + "%" }}
            />
          </div>
          {comp.warnings.map((w, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 6,
                fontSize: 11.5,
                color: "var(--fearless)",
              }}
            >
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{w}</span>
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div>
      {/* Series Control Bar */}
      <div className="panel series-bar">
        <div className="series-controls">
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            <span className="badge badge-blue">Blue</span>
            <select
              className="select"
              aria-label="Team A"
              value={series.teamA}
              onChange={(e) => onUpdateSeriesSettings({ teamA: e.target.value })}
            >
              {availableTeams.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <span className="series-score-pill tabular" data-testid="series-score">
            <span>{score.teamA}</span>
            <span style={{ color: "var(--text-muted)" }}>–</span>
            <span>{score.teamB}</span>
          </span>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            <span className="badge badge-red">Red</span>
            <select
              className="select"
              aria-label="Team B"
              value={series.teamB}
              onChange={(e) => onUpdateSeriesSettings({ teamB: e.target.value })}
            >
              {availableTeams.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <select
            className="select"
            aria-label="Series format"
            value={series.format}
            onChange={(e) => onUpdateSeriesSettings({ format: e.target.value as DraftFormat })}
          >
            <option value="Bo3">Best of 3</option>
            <option value="Bo5">Best of 5</option>
          </select>

          <select
            className="select"
            aria-label="Fearless Draft mode"
            value={series.fearlessMode}
            onChange={(e) =>
              onUpdateSeriesSettings({ fearlessMode: e.target.value as FearlessMode })
            }
          >
            <option value="hard">Hard Fearless (Global Lock)</option>
            <option value="soft">Soft Fearless (Team-Only)</option>
            <option value="standard">Standard Draft</option>
          </select>

          <button
            type="button"
            className="btn btn-sm"
            onClick={onSwapCurrentSides}
            title="Swap Blue and Red sides for the current game"
          >
            <ArrowLeftRight size={13} />
            Swap Sides
          </button>
        </div>

        <div className="game-pills" role="tablist" aria-label="Series games">
          {series.games.map((g, idx) => (
            <button
              key={g.gameNumber}
              type="button"
              role="tab"
              aria-selected={idx === series.activeGameIndex}
              className={"game-pill tabular" + (idx === series.activeGameIndex ? " active" : "")}
              onClick={() => onChangeGame(idx)}
              data-testid={"game-tab-" + g.gameNumber}
            >
              Game {g.gameNumber}
              {g.winner && <Check size={12} />}
            </button>
          ))}
        </div>
      </div>

      {/* Coaching Draft Plan Strip */}
      <section className="panel draft-plan-strip" aria-label="Pre-game Draft Plan">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Sparkles size={14} style={{ color: "var(--accent)" }} />
            <strong style={{ fontSize: 13 }}>
              Game {game.gameNumber} Draft Plan ({game.blueTeam} vs {game.redTeam})
            </strong>
            <span className="badge badge-fearless tabular" data-testid="fearless-count-badge">
              <Lock size={11} /> {allGameLockouts.size} Fearless Locked
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setPlanExpanded((v) => !v)}
          >
            {planExpanded ? (
              <>
                Hide Plan <ChevronUp size={13} />
              </>
            ) : (
              <>
                Show Plan <ChevronDown size={13} />
              </>
            )}
          </button>
        </div>

        {planExpanded && (
          <div className="draft-plan-grid">
            <div>
              <div className="plan-col-label">Priority Target Bans vs {draftPlan.opponentTeam}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {draftPlan.priorityBans.length > 0 ? (
                  draftPlan.priorityBans.map((b) => {
                    const champ = champById.get(b.championId);
                    if (!champ) return null;
                    return (
                      <div
                        key={b.championId}
                        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}
                      >
                        <ChampionAvatar champion={champ} size={24} />
                        <strong>{champ.name}</strong>
                        <span style={{ color: "var(--text-muted)" }}>— {b.reason}</span>
                      </div>
                    );
                  })
                ) : (
                  <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                    Top opponent comfort picks are already banned or Fearless-locked.
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="plan-col-label">Macro Counter-Plan</div>
              <ul className="plan-list">
                {draftPlan.macroDirectives.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="plan-col-label">Fearless Series State</div>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                {draftPlan.fearlessSummary}
              </p>
              {draftPlan.pinchTargetRole && (
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
                  <span className="badge badge-fearless">
                    Pinch Target: {draftPlan.pinchTargetRole.role}
                  </span>
                  <span className="panel-subtitle tabular">
                    {draftPlan.pinchTargetRole.topTwoShare}% top-2 share
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Main 3-Column Draft Board */}
      <div className="draft-board">
        {renderSidePanel("blue")}

        <section className="panel pool-column" aria-label="Champion selection and recommendations">
          <div className="turn-banner">
            <div>
              {currentStep ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span
                    className={
                      "badge " + (currentStep.side === "blue" ? "badge-blue" : "badge-red")
                    }
                  >
                    Step {currentStep.index + 1}/20 · Phase {currentStep.phase}
                  </span>
                  <strong style={{ fontSize: 14 }} data-testid="active-turn-label">
                    {currentStep.label} — {actingTeam}
                  </strong>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="badge badge-success">Draft Complete</span>
                  <strong style={{ fontSize: 14 }} data-testid="active-turn-label">
                    Game {game.gameNumber} locked in — record winner to advance series
                  </strong>
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onUndo}
                disabled={game.currentStepIndex === 0}
                title="Undo last ban or pick"
              >
                <Undo2 size={13} /> Undo
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onAutoDraftRemaining}
                disabled={isDraftComplete}
                data-testid="auto-draft-btn"
                title="Fill remaining draft steps using tactical recommendations"
              >
                <Zap size={13} /> Auto-Draft
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onResetGame}
                disabled={game.currentStepIndex === 0}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </div>

          {isDraftComplete ? (
            <div
              style={{
                margin: "0 16px 12px",
                padding: "14px 16px",
                borderRadius: "var(--radius-md)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface-elevated)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                  Record Game {game.gameNumber} Winner
                </div>
                <div className="panel-subtitle">
                  Recording a winner locks all 10 picked champions into the Fearless Ledger and opens
                  Game {game.gameNumber + 1}.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-blue"
                  onClick={() => onRecordWinner("blue")}
                  data-testid="record-blue-win"
                >
                  <Trophy size={14} /> {game.blueTeam} Won (Blue)
                </button>
                <button
                  type="button"
                  className="btn btn-red"
                  onClick={() => onRecordWinner("red")}
                  data-testid="record-red-win"
                >
                  <Trophy size={14} /> {game.redTeam} Won (Red)
                </button>
              </div>
            </div>
          ) : (
            recommendations.length > 0 && (
              <div>
                <div
                  style={{
                    padding: "0 16px 6px",
                    fontSize: 11,
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                  }}
                >
                  Suggested {currentStep.action === "ban" ? "Bans" : "Picks"} for {actingTeam}
                </div>
                <div className="recs-strip">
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
                        <ChampionAvatar champion={champ} size={32} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 6,
                            }}
                          >
                            <strong style={{ fontSize: 12.5 }}>{champ.name}</strong>
                            <span className="badge" style={{ fontSize: 10 }}>
                              {rec.tag}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: 11.5,
                              color: "var(--text-muted)",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {rec.reason}
                          </div>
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
            <div style={{ position: "relative", flex: "1 1 180px", minWidth: 160 }}>
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                }}
              />
              <input
                ref={searchRef}
                type="search"
                className="input"
                style={{ width: "100%", paddingLeft: 30 }}
                placeholder="Search champions... (press /)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search champions"
              />
            </div>

            <div className="role-filters" role="group" aria-label="Role filter">
              {(["All", ...ROLES] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  className={"filter-chip" + (roleFilter === role ? " active" : "")}
                  onClick={() => setRoleFilter(role)}
                >
                  {role}
                </button>
              ))}
            </div>

            <select
              className="select"
              aria-label="Pool availability filter"
              value={poolFilter}
              onChange={(e) => setPoolFilter(e.target.value as "all" | "available" | "locked")}
            >
              <option value="all">All ({champions.length})</option>
              <option value="available">Available Only</option>
              <option value="locked">Fearless Locked ({lockouts.size})</option>
            </select>
          </div>

          {/* Champion Grid or Empty State */}
          {filteredChampions.length === 0 ? (
            <div className="state-box" data-testid="empty-pool-state">
              <Search size={20} style={{ color: "var(--text-muted)" }} />
              <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                No champions match your filters
              </div>
              <div style={{ fontSize: 12.5 }}>
                Try clearing the search query or switching back to All roles / All availability.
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
                      "champ-card" +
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
                    title={check.reason ?? champ.name + " (" + champ.roles.join("/") + ")"}
                    data-testid={"champ-" + champ.id}
                  >
                    <ChampionAvatar champion={champ} size={44} />
                    <div className="champ-name">{champ.name}</div>
                    {lock ? (
                      <span className="champ-lock-tag tabular">LOCKED · G{lock.gameNumber}</span>
                    ) : isUsed ? (
                      <span className="champ-meta">In Game</span>
                    ) : (
                      <span className="champ-meta">
                        {champ.roles[0]} · {champ.damageType}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Action Footer */}
          <div className="action-footer">
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
              {selectedChampId ? (
                <>
                  Selected: <strong>{champById.get(selectedChampId)?.name}</strong> (double-click or
                  press Lock In)
                </>
              ) : (
                "Select a champion from the grid or click a recommendation above."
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

        {renderSidePanel("red")}
      </div>

      {/* Fearless Lockout Ledger */}
      <section className="panel fearless-ledger" aria-label="Fearless Draft Lockout Ledger">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div>
            <h2 className="panel-title">
              <Lock size={14} style={{ color: "var(--fearless)" }} />
              Fearless Lockout Ledger — Entering Game {game.gameNumber}
            </h2>
            <div className="panel-subtitle">
              {series.fearlessMode === "hard"
                ? "Hard Fearless: every champion picked by either team in earlier games is permanently unavailable."
                : series.fearlessMode === "soft"
                ? "Soft Fearless: teams cannot repeat their own picks from earlier games."
                : "Standard Draft: cross-game Fearless lockouts are disabled."}
            </div>
          </div>
          <span className="badge badge-fearless tabular">
            {allGameLockouts.size} / {champions.length} Champions Burned
          </span>
        </div>

        <div className="role-pressure-grid">
          {rolePressure.map((rp) => {
            const pct = Math.min(100, Math.round((rp.lockedCount / rp.metaPoolSize) * 100));
            return (
              <div key={rp.role} className="pressure-card">
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <strong>{rp.role}</strong>
                  <span className="tabular" style={{ color: "var(--text-muted)" }}>
                    {rp.lockedCount} locked
                  </span>
                </div>
                <div className="pressure-bar-track">
                  <div className="pressure-bar-fill" style={{ width: pct + "%" }} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4, minHeight: 20 }}>
                  {rp.lockedIds.length === 0 ? (
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Pool intact</span>
                  ) : (
                    rp.lockedIds.map((id) => {
                      const c = champById.get(id);
                      const entry = allGameLockouts.get(id);
                      if (!c || !entry) return null;
                      return (
                        <span key={id} className="badge badge-fearless" style={{ fontSize: 10 }}>
                          {c.name} · G{entry.gameNumber}
                        </span>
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
