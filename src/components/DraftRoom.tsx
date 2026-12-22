import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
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
  const [planExpanded, setPlanExpanded] = useState(() => (typeof window !== "undefined" ? window.innerWidth > 960 : true));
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

  const selectedChamp = selectedChampId ? champById.get(selectedChampId) : null;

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
              {isBlue ? "Blue side" : "Red side"} · {isBlue ? profile.blueWinRate : profile.redWinRate}% WR · {profile.games}G
            </div>
          </div>
          {game.winner === side && <span className="win-flag">WIN</span>}
        </div>

        <div className="bans-block">
          <div className="bans-label">Bans</div>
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
                  <ChampionAvatar champion={champ} size={38} />
                ) : (
                  <div className="pick-empty-box" aria-hidden="true" />
                )}
                <div className="pick-info">
                  <div className={"pick-name" + (!champ ? " empty" : "")}>
                    {champ ? champ.name : isTurn ? "Selecting…" : ROLES[idx]}
                  </div>
                  <div className="pick-sub">
                    {champ ? champ.roles.join(" / ") + " · " + champ.damageType : isTurn ? ROLES[idx] : "Open"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="comp-footer">
          <div className="comp-footer-row">
            <span>Damage mix</span>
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
        <div className="matchup-controls">
          <label className="team-picker">
            <span className="side-dot blue" aria-hidden="true" />
            <select
              className="select select-inline"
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

          <span className="score-readout" data-testid="series-score">
            <span>{score.teamA}</span>
            <span style={{ color: "var(--text-muted)" }}>:</span>
            <span>{score.teamB}</span>
          </span>

          <label className="team-picker">
            <span className="side-dot red" aria-hidden="true" />
            <select
              className="select select-inline"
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

          <span className="control-sep" aria-hidden="true" />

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
            className="btn btn-ghost btn-sm"
            onClick={onSwapCurrentSides}
            title="Swap Blue and Red sides for the current game"
          >
            <ArrowLeftRight size={13} />
            Swap sides
          </button>
        </div>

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
      </div>

      {/* Collapsible Coach's Brief (Hairline-ruled, no sparkle, no card box) */}
      <section className="coach-brief" aria-label="Pre-game Draft Plan">
        <div className="coach-brief-head">
          <div className="coach-brief-title">
            <span>
              Game {game.gameNumber} Coaching Brief · {game.blueTeam} vs {game.redTeam}
            </span>
            <span className="fearless-counter" data-testid="fearless-count-badge">
              <span className="side-dot fearless" aria-hidden="true" />
              {allGameLockouts.size} Fearless locked
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setPlanExpanded((v) => !v)}
          >
            {planExpanded ? (
              <>
                Hide brief <ChevronUp size={13} />
              </>
            ) : (
              <>
                Show brief <ChevronDown size={13} />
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
                        <ChampionAvatar champion={champ} size={22} />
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
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                {draftPlan.fearlessSummary}
              </p>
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

      {/* Main 3-Column Architectural Draft Desk */}
      <div className="draft-desk">
        {renderSideColumn("blue")}

        <section className="center-col" aria-label="Champion selection and recommendations">
          <div className="turn-bar">
            <div className="turn-heading-wrap">
              {currentStep ? (
                <>
                  <span className={"step-code " + currentStep.side}>
                    {String(currentStep.index + 1).padStart(2, "0")}/20 · P{currentStep.phase}
                  </span>
                  <h1 className="turn-title" data-testid="active-turn-label">
                    {currentStep.label} — {actingTeam}
                  </h1>
                </>
              ) : (
                <>
                  <span className="step-code complete">20/20 · COMPLETE</span>
                  <h1 className="turn-title" data-testid="active-turn-label">
                    Game {game.gameNumber} Draft Locked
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
                <Undo2 size={13} /> Undo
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
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </div>

          {isDraftComplete ? (
            <div className="winner-strip">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                  Record Game {game.gameNumber} winner
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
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
                <div className="recs-label">
                  Suggested {currentStep.action === "ban" ? "bans" : "picks"} for {actingTeam}
                </div>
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
                        <ChampionAvatar champion={champ} size={30} />
                        <div className="rec-body">
                          <div className="rec-top">
                            <span className="rec-name">{champ.name}</span>
                            <span className="rec-tag">{rec.tag}</span>
                          </div>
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
              <Search size={13} className="search-icon" />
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

            <select
              className="select"
              aria-label="Pool availability filter"
              value={poolFilter}
              onChange={(e) => setPoolFilter(e.target.value as "all" | "available" | "locked")}
            >
              <option value="all">All ({champions.length})</option>
              <option value="available">Available</option>
              <option value="locked">Fearless Locked ({lockouts.size})</option>
            </select>
          </div>

          {/* Portrait-First Champion Grid */}
          {filteredChampions.length === 0 ? (
            <div className="state-box" data-testid="empty-pool-state">
              <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                No champions match your filters
              </div>
              <div style={{ fontSize: 12.5 }}>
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
                  <span style={{ color: "var(--text-muted)" }}>
                    · {selectedChamp.roles.join(" / ")} · {selectedChamp.damageType}
                  </span>
                </>
              ) : (
                "Select a portrait or click a suggestion above to draft."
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
                ? "Hard Fearless: every champion picked by either team in earlier games is permanently unavailable."
                : series.fearlessMode === "soft"
                ? "Soft Fearless: teams cannot repeat their own picks from earlier games."
                : "Standard Draft: cross-game Fearless lockouts are disabled."}
            </div>
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--fearless)" }}>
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
                  <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {rp.lockedCount} locked
                  </span>
                </div>
                <div className="pressure-track">
                  <div className="pressure-fill" style={{ width: pct + "%" }} />
                </div>
                <div className="burned-list">
                  {rp.lockedIds.length === 0 ? (
                    <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Pool intact</span>
                  ) : (
                    rp.lockedIds.map((id) => {
                      const c = champById.get(id);
                      const entry = allGameLockouts.get(id);
                      if (!c || !entry) return null;
                      return (
                        <div key={id} className="burned-item">
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <ChampionAvatar champion={c} size={18} />
                            <span>{c.name}</span>
                          </span>
                          <span className="mono" style={{ fontSize: 10.5, color: "var(--fearless)" }}>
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
