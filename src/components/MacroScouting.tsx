import { useMemo } from "react";
import { Champion, TeamMacroProfile } from "../types/domain";
import { LeagueBaseline } from "../engine/scoutingEngine";
import { ChampionAvatar } from "./ChampionAvatar";
import { MenuSelect } from "./MenuSelect";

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
  const teamOptions = useMemo(
    () => availableTeams.map((t) => ({ value: t, label: t })),
    [availableTeams]
  );

  const compareOptions = useMemo(
    () => [
      { value: "__baseline__", label: "Dataset Baseline" },
      ...availableTeams
        .filter((t) => t !== selectedTeam)
        .map((t) => ({ value: t, label: t })),
    ],
    [availableTeams, selectedTeam]
  );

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
        <strong style={{ color: "var(--text-primary)", fontSize: 16 }}>No scouting matches found</strong>
        <p style={{ margin: 0, maxWidth: 420 }}>
          Select a team with recorded games or import custom scrim JSON in Series &amp; Data.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Editorial Scouting Header */}
      <div className="dossier-header">
        <div className="dossier-title-block">
          <div className="dossier-controls">
            <span className="dossier-field-label">Scouting</span>
            <MenuSelect
              ariaLabel="Scout team selector"
              value={selectedTeam}
              options={teamOptions}
              onChange={onSelectTeam}
              searchable
              testId="scout-team-select"
            />
            <span className="dossier-field-label">vs</span>
            <MenuSelect
              ariaLabel="Compare team selector"
              value={compareTeam}
              options={compareOptions}
              onChange={onSelectCompareTeam}
              searchable
              testId="compare-team-select"
            />
          </div>
          <div className="dossier-headline-row">
            <h1 className="dossier-team-title">{profile.teamName}</h1>
            <span className="dossier-identity">{profile.macroIdentity}</span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onStartSeriesAgainst(selectedTeam)}
        >
          Prep Fearless Draft vs {selectedTeam}
        </button>
      </div>

      {/* Inline Baseline Ledger (replaces 4-box KPI dashboard) */}
      <div className="baseline-ledger">
        <div className="baseline-item">
          <span className="baseline-kicker">Record</span>
          <span className="baseline-val tabular">{profile.winRate}% WR</span>
          <span className="baseline-sub tabular">
            {profile.wins}W–{profile.games - profile.wins}L ({profile.games}G)
          </span>
        </div>

        <div className="baseline-item">
          <span className="baseline-kicker">Side Split</span>
          <span className="baseline-val tabular">
            <span style={{ color: "var(--blue-side)" }}>{profile.blueWinRate}% B</span>
            <span style={{ color: "var(--text-muted)", margin: "0 6px" }}>/</span>
            <span style={{ color: "var(--red-side)" }}>{profile.redWinRate}% R</span>
          </span>
          <span className="baseline-sub tabular">
            {profile.blueGames} Blue · {profile.redGames} Red
          </span>
        </div>

        <div className="baseline-item">
          <span className="baseline-kicker">Avg Tempo</span>
          <span className="baseline-val tabular">{profile.avgDurationMin}m</span>
          <span className="baseline-sub tabular">
            &lt;31m {profile.fastGameWinRate}% · 35m+ {profile.lateGameWinRate}%
          </span>
        </div>

        <div className="baseline-item">
          <span className="baseline-kicker">Economy</span>
          <span className="baseline-val tabular">{profile.avgGoldPerMin.toLocaleString()} GPM</span>
          <span className="baseline-sub">
            {profile.topSideBiasScore > 0.2
              ? "Top-side bias"
              : profile.topSideBiasScore < -0.2
              ? "Bot-side bias"
              : "Balanced map split"}
          </span>
        </div>
      </div>

      {/* Objective Priority Matrix + Editorial Counter-Playbook */}
      <div className="split-two">
        <section className="split-pane" aria-label="Objective Priority Matrix">
          <div className="pane-head">
            <h2 className="section-title">Objective Priority</h2>
            <div className="obj-legend">
              <span>
                <span className="legend-swatch" style={{ background: "var(--ink)" }} />
                {profile.teamName}
              </span>
              <span>
                <span className="legend-swatch" style={{ background: "var(--border-strong)" }} />
                {compareProfile ? compareProfile.teamName : "Baseline"}
              </span>
            </div>
          </div>

          <div className="obj-list">
            {objectiveRows.map((row) => {
              const valPct = Math.min(100, (row.value / row.max) * 100);
              const refPct = Math.min(100, (row.ref / row.max) * 100);
              const diff = +(row.value - row.ref).toFixed(2);
              return (
                <div key={row.label} className="obj-row">
                  <div className="obj-row-head">
                    <span className="obj-label">{row.label}</span>
                    <span className="mono obj-nums">
                      <strong>{row.value}</strong>
                      <span style={{ color: "var(--text-muted)" }}> vs {row.ref} </span>
                      <span style={{ color: diff >= 0 ? "var(--positive)" : "var(--negative)", fontWeight: 600 }}>
                        ({diff >= 0 ? "+" : ""}{diff})
                      </span>
                    </span>
                  </div>
                  <div className="obj-tracks">
                    <div className="obj-track">
                      <div className="obj-fill-team" style={{ width: valPct + "%" }} />
                    </div>
                    <div className="obj-track ref">
                      <div className="obj-fill-ref" style={{ width: refPct + "%" }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="split-pane" aria-label="Macro Counter-Playbook">
          <div className="pane-head">
            <h2 className="section-title">Counter-Playbook</h2>
            <span className="pane-meta">From {profile.games} recorded games</span>
          </div>

          <p className="playbook-lead">
            {profile.teamName} averages {profile.avgDurationMin}m games ({profile.winRate}% WR),
            securing {profile.avgDragons} dragons, {profile.avgVoidGrubs} voidgrubs, and{" "}
            {profile.avgTowers} towers per game.
          </p>

          <ol className="playbook-list">
            {profile.counterPlaybook.map((item, idx) => (
              <li key={idx} className="playbook-item">
                <span className="playbook-num">0{idx + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Role Pool Depth Table */}
      <section className="section-block" aria-label="Fearless Draft Role Pool Depth">
        <div className="section-head">
          <div>
            <h2 className="section-title">Fearless Pool Depth &amp; Pinch Risk</h2>
            <div className="section-sub">
              Top-2 champion concentration per role across {profile.games} recorded games.
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th className="num">Unique</th>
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
                    <span className={"risk-label " + rd.pinchRisk.toLowerCase()}>
                      <span className="risk-dot" aria-hidden="true" />
                      {rd.pinchRisk}
                    </span>
                  </td>
                  <td>
                    <div className="comfort-list">
                      {rd.topChampions.map((tc) => {
                        const champ = champById.get(tc.championId);
                        if (!champ) return null;
                        return (
                          <span key={tc.championId} className="comfort-item">
                            <ChampionAvatar champion={champ} size={22} />
                            <strong>{champ.name}</strong>
                            <span className="mono comfort-meta">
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
    </div>
  );
}
