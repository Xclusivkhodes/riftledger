import { useMemo } from "react";
import { Compass, ShieldAlert, Target, TrendingUp } from "lucide-react";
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
      <div className="panel state-box">
        <Compass size={22} style={{ color: "var(--text-muted)" }} />
        <strong style={{ color: "var(--text-primary)" }}>No scouting matches found</strong>
        <p style={{ margin: 0, maxWidth: 420 }}>
          Select a team with recorded games or import custom scrim JSON in Series &amp; Data.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Header Bar */}
      <div className="panel series-bar">
        <div className="series-controls">
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
            <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>Scout Team</span>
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
            <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>Compare vs</span>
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

          <span className="badge">{profile.macroIdentity}</span>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onStartSeriesAgainst(selectedTeam)}
        >
          <Target size={13} /> Prep Fearless Draft vs {selectedTeam}
        </button>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="panel kpi-card">
          <div className="kpi-label">Overall Record</div>
          <div className="kpi-value tabular">{profile.winRate}% WR</div>
          <div className="kpi-sub tabular">
            {profile.wins}W – {profile.games - profile.wins}L ({profile.games} recorded games)
          </div>
        </div>

        <div className="panel kpi-card">
          <div className="kpi-label">Side Win Rate Split</div>
          <div className="kpi-value tabular" style={{ fontSize: 20 }}>
            <span style={{ color: "var(--blue-side)" }}>{profile.blueWinRate}% B</span>
            <span style={{ color: "var(--text-muted)", margin: "0 6px" }}>/</span>
            <span style={{ color: "var(--red-side)" }}>{profile.redWinRate}% R</span>
          </div>
          <div className="kpi-sub tabular">
            {profile.blueGames} Blue · {profile.redGames} Red games
          </div>
        </div>

        <div className="panel kpi-card">
          <div className="kpi-label">Avg Game Tempo</div>
          <div className="kpi-value tabular">{profile.avgDurationMin}m</div>
          <div className="kpi-sub tabular">
            &lt;31m: {profile.fastGameWinRate}% WR · 35m+: {profile.lateGameWinRate}% WR
          </div>
        </div>

        <div className="panel kpi-card">
          <div className="kpi-label">Economy &amp; Objective Bias</div>
          <div className="kpi-value tabular">{profile.avgGoldPerMin} GPM</div>
          <div className="kpi-sub">
            {profile.topSideBiasScore > 0.2
              ? "Top-side bias (Voidgrubs/Herald)"
              : profile.topSideBiasScore < -0.2
              ? "Bot-side bias (Dragon stacking)"
              : "Balanced Top/Bot map split"}
          </div>
        </div>
      </div>

      {/* Objective Matrix + Counter Playbook */}
      <div className="scouting-grid">
        <section className="panel" aria-label="Objective Priority Matrix">
          <div className="panel-header">
            <h2 className="panel-title">
              <TrendingUp size={14} /> Objective Priority Matrix
            </h2>
            <span className="panel-subtitle">
              {profile.teamName} vs {compareProfile ? compareProfile.teamName : "Dataset Baseline"}
            </span>
          </div>

          <div style={{ padding: "16px" }}>
            <div style={{ display: "flex", gap: 16, marginBottom: 14, fontSize: 12 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: "var(--accent)",
                    display: "inline-block",
                  }}
                />
                {profile.teamName}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)" }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: "var(--border-strong)",
                    display: "inline-block",
                  }}
                />
                {compareProfile ? compareProfile.teamName : "Dataset Baseline"}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {objectiveRows.map((row) => {
                const valPct = Math.min(100, (row.value / row.max) * 100);
                const refPct = Math.min(100, (row.ref / row.max) * 100);
                const delta = Number((row.value - row.ref).toFixed(2));
                return (
                  <div key={row.label}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 12.5,
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ fontWeight: 500 }}>{row.label}</span>
                      <span className="tabular">
                        <strong>{row.value}</strong>
                        <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>
                          vs {row.ref} ({delta >= 0 ? "+" : ""}
                          {delta})
                        </span>
                      </span>
                    </div>
                    <svg
                      width="100%"
                      height="14"
                      viewBox="0 0 400 14"
                      preserveAspectRatio="none"
                      aria-label={row.label + " comparison bar"}
                    >
                      <rect x="0" y="0" width="400" height="6" rx="3" fill="var(--bg-surface-muted)" />
                      <rect x="0" y="0" width={valPct * 4} height="6" rx="3" fill="var(--accent)" />
                      <rect x="0" y="8" width="400" height="5" rx="2.5" fill="var(--bg-surface-muted)" />
                      <rect
                        x="0"
                        y="8"
                        width={refPct * 4}
                        height="5"
                        rx="2.5"
                        fill="var(--border-strong)"
                      />
                    </svg>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="panel" aria-label="Macro Counter Playbook">
          <div className="panel-header">
            <h2 className="panel-title">
              <ShieldAlert size={14} /> Macro Counter-Playbook
            </h2>
            <span className="panel-subtitle">Derived from real match averages</span>
          </div>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              {profile.macroSummary}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {profile.counterPlaybook.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-surface-elevated)",
                    fontSize: 12.5,
                    color: "var(--text-primary)",
                  }}
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Fearless Pool Depth Stress Test */}
      <section className="panel" style={{ marginBottom: 16 }} aria-label="Fearless Pool Depth">
        <div className="panel-header">
          <h2 className="panel-title">Fearless Draft Pool Depth &amp; Role Pinch Risk</h2>
          <span className="panel-subtitle">
            Concentration in top-2 picks per role across {profile.games} games
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Unique Picks</th>
                <th>Top-2 Concentration</th>
                <th>Pinch Risk</th>
                <th>Primary Comfort Champions</th>
              </tr>
            </thead>
            <tbody>
              {profile.roleDepth.map((rd) => (
                <tr key={rd.role}>
                  <td style={{ fontWeight: 600 }}>{rd.role}</td>
                  <td className="tabular">{rd.uniqueChampions}</td>
                  <td className="tabular">{rd.topTwoShare}%</td>
                  <td>
                    <span
                      className={
                        "badge " +
                        (rd.pinchRisk === "High"
                          ? "badge-red"
                          : rd.pinchRisk === "Medium"
                          ? "badge-fearless"
                          : "badge-success")
                      }
                    >
                      {rd.pinchRisk}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {rd.topChampions.slice(0, 4).map((tc) => {
                        const c = champById.get(tc.championId);
                        if (!c) return null;
                        return (
                          <span
                            key={tc.championId}
                            className="badge tabular"
                            style={{ gap: 5, paddingLeft: 4 }}
                          >
                            <ChampionAvatar champion={c} size={18} />
                            {c.name} ({tc.picks}G · {tc.winRate}%)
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

      {/* Most Picked & Most Banned Against */}
      <div className="scouting-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Top Picked Champions</h2>
            <span className="panel-subtitle">Win rate &amp; sample count</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Champion</th>
                  <th>Picks</th>
                  <th>Win Rate</th>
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
                          <ChampionAvatar champion={c} size={26} />
                          <span style={{ fontWeight: 500 }}>{c.name}</span>
                        </div>
                      </td>
                      <td className="tabular">{p.picks}</td>
                      <td className="tabular">
                        <span className={p.winRate >= 55 ? "badge badge-success" : "badge"}>
                          {p.winRate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Most Banned Against {profile.teamName}</h2>
            <span className="panel-subtitle">Opponents&apos; top respect bans</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Champion</th>
                  <th>Times Banned</th>
                  <th>Share of Games</th>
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
                          <ChampionAvatar champion={c} size={26} />
                          <span style={{ fontWeight: 500 }}>{c.name}</span>
                        </div>
                      </td>
                      <td className="tabular">{b.count}</td>
                      <td className="tabular">{pct}%</td>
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
