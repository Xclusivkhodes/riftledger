import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  History,
  Play,
  RefreshCw,
  RotateCcw,
  Upload,
} from "lucide-react";
import {
  Champion,
  DatasetPayload,
  DraftSeries,
  HistoricalSeriesSummary,
} from "../types/domain";
import { exportSeriesMarkdown } from "../data/dataLoader";
import { getFearlessLockouts, getSeriesScore } from "../engine/fearlessEngine";

interface SeriesDataViewProps {
  series: DraftSeries;
  dataset: DatasetPayload;
  historicalSeries: HistoricalSeriesSummary[];
  champById: Map<string, Champion>;
  onLoadHistoricalSeries: (hist: HistoricalSeriesSummary) => void;
  onImportCustomJson: (raw: string) => { ok: true; count: number } | { ok: false; error: string };
  onResetToBundledData: () => void;
  onSimulateReload: () => void;
}

export function SeriesDataView({
  series,
  dataset,
  historicalSeries,
  champById,
  onLoadHistoricalSeries,
  onImportCustomJson,
  onResetToBundledData,
  onSimulateReload,
}: SeriesDataViewProps) {
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const score = useMemo(() => getSeriesScore(series), [series]);
  const markdown = useMemo(() => exportSeriesMarkdown(series, champById), [series, champById]);

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      handleDownload("riftledger-draft-plan.md", markdown, "text/markdown");
    }
  };

  const handleImportSubmit = () => {
    setImportError(null);
    setImportSuccess(null);
    const res = onImportCustomJson(importText);
    if (!res.ok) {
      setImportError(res.error);
    } else {
      setImportSuccess("Imported " + res.count + " verified match records into Riftledger.");
      setImportText("");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Active Series Ledger & Export */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              Active Series Ledger: {series.teamA} {score.teamA} – {score.teamB} {series.teamB}
            </h2>
            <div className="panel-subtitle">
              {series.format} · {series.fearlessMode.toUpperCase()} Fearless Draft
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-sm" onClick={handleCopyMarkdown}>
              {copied ? <CheckCircle2 size={13} /> : <Download size={13} />}
              {copied ? "Copied Markdown" : "Copy Draft Plan (MD)"}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                handleDownload(
                  "riftledger-series.json",
                  JSON.stringify(series, null, 2),
                  "application/json"
                )
              }
            >
              <Download size={13} /> Export JSON
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Game</th>
                <th>Blue Side</th>
                <th>Red Side</th>
                <th>Status / Winner</th>
                <th>Fearless Locked Entering</th>
                <th>Blue Picks</th>
                <th>Red Picks</th>
              </tr>
            </thead>
            <tbody>
              {series.games.map((g, idx) => {
                const locked = getFearlessLockouts(series, idx);
                const fmt = (ids: (string | null)[]) =>
                  ids
                    .filter(Boolean)
                    .map((id) => champById.get(id!)?.name ?? id)
                    .join(", ") || "—";
                return (
                  <tr key={g.gameNumber}>
                    <td className="tabular" style={{ fontWeight: 600 }}>
                      G{g.gameNumber}
                    </td>
                    <td>{g.blueTeam}</td>
                    <td>{g.redTeam}</td>
                    <td>
                      {g.winner ? (
                        <span className="badge badge-success">
                          {g.winner === "blue" ? g.blueTeam : g.redTeam}
                        </span>
                      ) : (
                        <span className="badge">Step {g.currentStepIndex}/20</span>
                      )}
                    </td>
                    <td className="tabular">{locked.size}</td>
                    <td style={{ fontSize: 12 }}>{fmt(g.bluePicks)}</td>
                    <td style={{ fontSize: 12 }}>{fmt(g.redPicks)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Historical Real Pro Series Browser */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <History size={14} /> Real 2026 Pro Series Replay &amp; Fork
            </h2>
            <div className="panel-subtitle">
              Load an actual pro multi-game series from Leaguepedia into the Draft Room to inspect
              Fearless lockouts or fork the next game.
            </div>
          </div>
          <span className="badge tabular">{historicalSeries.length} Series</span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tournament</th>
                <th>Matchup</th>
                <th>Score</th>
                <th>Patch</th>
                <th>Date (UTC)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {historicalSeries.slice(0, 12).map((hs) => (
                <tr key={hs.matchId}>
                  <td style={{ fontWeight: 500 }}>{hs.tournament}</td>
                  <td>
                    {hs.teamA} vs {hs.teamB}
                  </td>
                  <td className="tabular">
                    {hs.scoreA} – {hs.scoreB}
                  </td>
                  <td className="tabular">{hs.patch}</td>
                  <td className="tabular" style={{ color: "var(--text-muted)" }}>
                    {hs.dateUtc.slice(0, 10)}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onLoadHistoricalSeries(hs)}
                      data-testid={"load-hist-" + hs.matchId}
                    >
                      <Play size={12} /> Load in Draft Room
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Data Provenance & Custom Scrim Import */}
      <div className="scouting-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Data Sources &amp; Attribution</h2>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onSimulateReload}
              data-testid="simulate-reload-btn"
            >
              <RefreshCw size={12} /> Re-sync Data
            </button>
          </div>
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
            <div>
              <strong>Champions:</strong> Riot Data Dragon{" "}
              <code className="tabular">{dataset.metadata.ddragonVersion}</code> (
              {dataset.champions.length} champions). Riftledger isn&apos;t endorsed by Riot Games and
              doesn&apos;t reflect the views or opinions of Riot Games.
            </div>
            <div>
              <strong>Match Records:</strong> {dataset.metadata.matchesSource} (
              {dataset.metadata.matchCount} games,{" "}
              {dataset.metadata.dateRangeUtc[0]?.slice(0, 10)} to{" "}
              {dataset.metadata.dateRangeUtc[1]?.slice(0, 10)}). All team win rates, objective
              averages, and champion pool counts are computed directly from these public records—no
              match statistics are fabricated.
            </div>
            <div>
              <strong>Coaching Recommendations:</strong> Draft priority bans, Fearless role-pinch
              alerts, and counter-playbook notes are deterministic heuristics computed on top of the
              real match metrics.
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Upload size={14} /> Import Custom Scrim / Match JSON
            </h2>
            {dataset.metadata.isCustomImport && (
              <button type="button" className="btn btn-sm" onClick={onResetToBundledData}>
                <RotateCcw size={12} /> Restore Bundled Pro Data
              </button>
            )}
          </div>
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <textarea
              className="textarea"
              rows={5}
              placeholder='Paste JSON array of matches: [{"blueTeam":"My Team","redTeam":"Opponent","winner":"blue","bluePicks":["Jayce","Vi","Orianna","Ezreal","Bard"],"redPicks":["Gnar","Nocturne","Akali","Kaisa","Rell"]}]'
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              aria-label="Custom match JSON input"
              data-testid="custom-json-input"
            />
            {importError && (
              <div className="error-banner" role="alert" data-testid="import-error-banner">
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{importError}</span>
              </div>
            )}
            {importSuccess && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--success-bg)",
                  color: "var(--success)",
                  fontSize: 12.5,
                }}
              >
                {importSuccess}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleImportSubmit}
                data-testid="import-json-btn"
              >
                Validate &amp; Import
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
