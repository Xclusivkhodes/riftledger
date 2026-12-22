import { useMemo } from "react";
import { Champion, TeamMacroProfile } from "../types/domain";
import { LeagueBaseline } from "../engine/scoutingEngine";
import { ChampionAvatar } from "./ChampionAvatar";

interface MacroScoutingProps {
  selectedTeam: string;
  compareTeam: string;
  availableTeams: string[];
  profile: TeamMacroProfile;
  compareProfile: TeamMacroProfile | null;
  baseline: LeagueBaseline;
  champById: Map<string, Champion>;
  onSelectTeam: (team: string) => void;
  onSelectCompareTeam: (team: string) => void;
  onStartSeriesAgainst: (opponentTeam: string) => void;
}

export function MacroScouting({
  selectedTeam,
  compareTeam,
  availableTeams,
  profile,
  compareProfile,
  baseline,
  champById,
  onSelectTeam,
  onSelectCompareTeam,
  onStartSeriesAgainst,
}: MacroScoutingProps) {
  const objectiveRows = useMemo(() => {
    const refLabel = compareProfile ? compareProfile.teamName : "Dataset Avg";
    return [
      {
        label: "Dragons / G",
        value: profile.avgDragons,
        ref: compareProfile ? compareProfile.avgDragons : baseline.avgDragons,
        max: 4.5,
      },
      {
        label: "Voidgrubs / G",
        value: profile.avgVoidGrubs,
        ref: compareProfile ? compareProfile.avgVoidGrubs : baseline.avgVoidGrubs,
        max: 4.5,
      },
      {
        label: "Rift Heralds / G",
        value: profile.avgHeralds,
        ref: compareProfile ? compareProfile.avgHeralds : baseline.avgHeralds,
        max: 1.2,
      },
      {
        label: "Barons / G",
        value: profile.avgBarons,
        ref: compareProfile ? compareProfile.avgBarons : baseline.avgBarons,
        max: 1.5,
      },
      {
        label: "Towers / G",
        value: profile.avgTowers,
        ref: compareProfile ? compareProfile.avgTowers : baseline.avgTowers,
        max: 11,
      },
      {
        label: "Kills / G",
        value: profile.avgKills,
        ref: compareProfile ? compareProfile.avgKills : baseline.avgKills,
        max: 24,
      },
    ].map((row) => ({ ...row, refLabel }));
  }, [profile, compareProfile, baseline]);

  if (profile.games === 0) {
    return (
      <div className="state-box">
        <strong style={{ color: "var(--text-primary)" }}>No scouting matches found</strong>
        <p style={{ margin: 0, maxWidth: 420 }}>
          Select a team with recorded games or import custom scrim JSON in Series &amp; Data.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Team & Comparison Control Strip */}
      <div className="matchup-strip">
        <div className="matchup-controls">
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
            <span style={{ color: "var(--text-muted)" }}>Scout</span>
            <select
              className="select"
              aria-label="Scout team selector"
              value={selectedTeam}
              onChange={(e) => onSelectTeam(e.target.value)}
              data-testid="scout-team-select"
            >
              {availableTeams.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
            <span style={{ color: "var(--text-muted)" }}>vs</span>
            <select
              className="select"
              aria-label="Compare team selector"
              value={compareTeam}
              onChange={(e) => onSelectCompareTeam(e.target.value)}
            >
              <option value="__baseline__">Dataset Baseline</option>
              {availableTeams
                .filter((t) => t !== selectedTeam)
                .map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
            </select>
          </label>

          <span className="control-sep" aria-hidden="true" />
          <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            {profile.macroIdentity}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onStartSeriesAgainst(selectedTeam)}
        >
          Prep Fearless Draft vs {selectedTeam}
        </button>
      </div>

      {/* Ruled 4-Column Stat Ledger (No boxed KPI cards) */}
      <div className="stat-ledger">
        <div className="stat-cell">
          <div className="stat-label">Overall record</div>
          <div className="stat-value tabular">{profile.winRate}% WR</div>
          <div className="stat-detail tabular">
            {profile.wins}W – {profile.games - profile.wins}L across {profile.games} games
          </div>
        </div>

        <div className="stat-cell">
          <div className="stat-label">Side win rate split</div>
          <div className="stat-value tabular" style={{ fontSize: 21 }}>
            <span style={{ color: "var(--blue-side)" }}>{profile.blueWinRate}% B</span>
            <span style={{ color: "var(--text-muted)", margin: "0 6px" }}>/</span>
            <span style={{ color: "var(--red-side)" }}>{profile.redWinRate}% R</span>
          </div>
          <div className="stat-detail tabular">
            {profile.blueGames} Blue · {profile.redGames} Red
          </div>
        </div>

        <div className="stat-cell">
          <div className="stat-label">Average game tempo</div>
          <div className="stat-value tabular">{profile.avgDurationMin}m</div>
          <div className="stat-detail tabular">
            &lt;31m: {profile.fastGameWinRate}% · 35m+: {profile.lateGameWinRate}%
          </div>
        </div>

        <div className="stat-cell">
          <div className="stat-label">Economy &amp; map bias</div>
          <div className="stat-value tabular">{profile.avgGoldPerMin.toLocaleString()} GPM</div>
          <div className="stat-detail">
            {profile.topSideBiasScore > 0.2
              ? "Top-side bias (Voidgrubs / Herald)"
              : profile.topSideBiasScore < -0.2
              ? "Bot-side bias (Dragon stacking)"
              : "Balanced Top / Bot map split"}
          </div>
        </div>
      </div>

      {/* Objective Priority Matrix + Editorial Counter-Playbook */}
      <div className="split-two">
        <section className="split-pane" aria-label="Objective Priority Matrix">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <h2 className="section-title">Objective Priority Matrix</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {profile.teamName} vs {compareProfile ? compareProfile.teamName : "Dataset Baseline"}
            </span>
          </div>

          <div className="obj-legend">
            <span>
              <span className="legend-swatch" style={{ background: "var(--ink)" }} />
              {profile.teamName}
            </span>
            <span>
              <span className="legend-swatch" style={{ background: "var(--border-strong)" }} />
              {compareProfile ? compareProfile.teamName : "Dataset Baseline"}
            </span>
          </div>

          <div className="obj-list">
            {objectiveRows.map((row) => {
              const valPct = Math.min(100, (row.value / row.max) * 100);
              const refPct = Math.min(100, (row.ref / row.max) * 100);
              const delta = Number((row.value - row.ref).toFixed(2));
              return (
                <div key={row.label}>
                  <div className="obj-row-head">
                    <span style={{ fontWeight: 500 }}>{row.label}</span>
                    <span className="mono" style={{ fontSize: 12 }}>
                      <strong>{row.value}</strong>
                      <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>
                        vs {row.ref}
                      </span>
                      <span
                        style={{
                          marginLeft: 6,
                          color:
                            delta > 0
                              ? "var(--positive)"
                              : delta < 0
                              ? "var(--negative)"
                              : "var(--text-muted)",
                        }}
                      >
                        ({delta >= 0 ? "+" : ""}{delta})
                      </span>
                    </span>
                  </div>
                  <svg
                    width="100%"
                    height="10"
                    viewBox="0 0 400 10"
                    preserveAspectRatio="none"
                    aria-label={row.label + " comparison bar"}
                  >
                    <rect x="0" y="0" width="400" height="4" fill="var(--bg-surface)" />
                    <rect x="0" y="0" width={valPct * 4} height="4" fill="var(--ink)" />
                    <rect x="0" y="6" width="400" height="3" fill="var(--bg-surface)" />
                    <rect x="0" y="6" width={refPct * 4} height="3" fill="var(--border-strong)" />
                  </svg>
                </div>
              );
            })}
          </div>
        </section>

        <section className="split-pane" aria-label="Macro Counter Playbook">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <h2 className="section-title">Macro Counter-Playbook</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              From real match averages
            </span>
          </div>

          <p className="playbook-summary">{profile.macroSummary}</p>

          <ol className="playbook-list">
            {profile.counterPlaybook.map((item, idx) => (
              <li key={idx} className="playbook-item">
                <span className="playbook-num">{String(idx + 1).padStart(2, "0")}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Fearless Pool Depth Stress Test */}
      <section className="section-block" aria-label="Fearless Pool Depth">
        <div className="section-head">
          <h2 className="section-title">Fearless Draft Pool Depth &amp; Role Pinch Risk</h2>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Concentration in top-2 picks per role across {profile.games} games
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th className="num">Unique Picks</th>
                <th className="num">Top-2 Share</th>
                <th>Pinch Risk</th>
                <th>Primary Comfort Champions</th>
              </tr>
            </thead>
            <tbody>
              {profile.roleDepth.map((rd) => (
                <tr key={rd.role}>
                  <td style={{ fontWeight: 600 }}>{rd.role}</td>
                  <td className="num mono">{rd.uniqueChampions}</td>
                  <td className="num mono">{rd.topTwoShare}%</td>
                  <td>
                    <span className="risk-indicator">
                      <span
                        className={
                          "side-dot " +
                          (rd.pinchRisk === "High"
                            ? "negative"
                            : rd.pinchRisk === "Medium"
                            ? "fearless"
                            : "positive")
                        }
                        aria-hidden="true"
                      />
                      {rd.pinchRisk}
                    </span>
                  </td>
                  <td>
                    <div className="comfort-inline">
                      {rd.topChampions.slice(0, 4).map((tc) => {
                        const c = champById.get(tc.championId);
                        if (!c) return null;
                        return (
                          <span key={tc.championId} className="comfort-item">
                            <ChampionAvatar champion={c} size={20} />
                            <span>{c.name}</span>
                            <span className="comfort-stat">
                              {tc.picks}G · {tc.winRate}%
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top Picked & Most Banned Against */}
      <div className="split-two" style={{ marginTop: 12, borderBottom: "none" }}>
        <section className="split-pane">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
            <h2 className="section-title">Top Picked Champions</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Sample &amp; win rate</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Champion</th>
                  <th className="num">Picks</th>
                  <th className="num">Win Rate</th>
                </tr>
              </thead>
              <tbody>
                {profile.mostPicked.slice(0, 8).map((p) => {
                  const c = champById.get(p.championId);
                  if (!c) return null;
                  return (
                    <tr key={p.championId}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <ChampionAvatar champion={c} size={24} />
                          <span style={{ fontWeight: 500 }}>{c.name}</span>
                        </div>
                      </td>
                      <td className="num mono">{p.picks}</td>
                      <td
                        className="num mono"
                        style={{ color: p.winRate >= 55 ? "var(--positive)" : "var(--text-primary)" }}
                      >
                        {p.winRate}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="split-pane">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
            <h2 className="section-title">Most Banned Against {profile.teamName}</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Respect bans</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Champion</th>
                  <th className="num">Bans</th>
                  <th className="num">Game Share</th>
                </tr>
              </thead>
              <tbody>
                {profile.mostBannedAgainst.slice(0, 8).map((b) => {
                  const c = champById.get(b.championId);
                  if (!c) return null;
                  const pct = Math.round((b.count / profile.games) * 100);
                  return (
                    <tr key={b.championId}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <ChampionAvatar champion={c} size={24} />
                          <span style={{ fontWeight: 500 }}>{c.name}</span>
                        </div>
                      </td>
                      <td className="num mono">{b.count}</td>
                      <td className="num mono">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
