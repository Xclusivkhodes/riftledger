import { ChangeEvent, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Download, RefreshCw, RotateCcw, Upload } from "lucide-react";
import {
  Champion,
  DatasetPayload,
  DraftSeries,
  HistoricalSeriesSummary,
} from "../types/domain";
import { exportSeriesMarkdown } from "../data/matchUtils";
import { getFearlessLockouts, getSeriesScore } from "../engine/fearlessEngine";

interface SeriesDataViewProps {
  series: DraftSeries;
  dataset: DatasetPayload;
  historicalSeries: HistoricalSeriesSummary[];
  champById: Map<string, Champion>;
  verificationNote: string | null;
  onLoadHistoricalSeries: (hist: HistoricalSeriesSummary) => void;
  onImportCustomJson: (raw: string) => { ok: true; count: number } | { ok: false; error: string };
  onResetToBundledData: () => void;
  onVerifyDataset: () => void;
}

export function SeriesDataView({
  series,
  dataset,
  historicalSeries,
  champById,
  verificationNote,
  onLoadHistoricalSeries,
  onImportCustomJson,
  onResetToBundledData,
  onVerifyDataset,
}: SeriesDataViewProps) {
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);
    try {
      const text = await file.text();
      setImportText(text);
      const res = onImportCustomJson(text);
      if (!res.ok) {
        setImportError(res.error);
      } else {
        setImportSuccess("Imported " + res.count + " verified match records from " + file.name + ".");
        setImportText("");
      }
    } catch {
      setImportError("Could not read file " + file.name + ".");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div>
      {/* Active Series Ledger & Export */}
      <section className="section-block" style={{ paddingTop: 18 }}>
        <div className="section-head">
          <div>
            <h2 className="section-title">
              Active Series Ledger — {series.teamA} vs {series.teamB} ({score.teamA}–{score.teamB})
            </h2>
            <div className="section-sub">
              {series.format} · {series.fearlessMode.toUpperCase()} Fearless Draft
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-sm" onClick={handleCopyMarkdown}>
              {copied ? <Check size={13} /> : <Download size={13} />}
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
                <th>Status</th>
                <th className="num">Fearless Locked</th>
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
                    <td className="mono" style={{ fontWeight: 600 }}>
                      G{g.gameNumber}
                    </td>
                    <td>{g.blueTeam}</td>
                    <td>{g.redTeam}</td>
                    <td>
                      {g.winner ? (
                        <span style={{ color: "var(--positive)", fontWeight: 500 }}>
                          {g.winner === "blue" ? g.blueTeam : g.redTeam} won
                        </span>
                      ) : (
                        <span className="mono" style={{ color: "var(--text-muted)", fontSize: 12 }}>
                          Step {g.currentStepIndex}/20
                        </span>
                      )}
                    </td>
                    <td className="num mono">{locked.size}</td>
                    <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>{fmt(g.bluePicks)}</td>
                    <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>{fmt(g.redPicks)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Historical Real Pro Series Browser */}
      <section className="section-block">
        <div className="section-head">
          <div>
            <h2 className="section-title">2026 Pro Series Replay &amp; Fork</h2>
            <div className="section-sub">
              Load an actual pro multi-game series from Leaguepedia into the Draft Room to inspect Fearless lockouts or fork the next game.
            </div>
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {historicalSeries.length} series
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tournament</th>
                <th>Matchup</th>
                <th className="num">Score</th>
                <th className="num">Patch</th>
                <th className="num">Date (UTC)</th>
                <th className="num">Action</th>
              </tr>
            </thead>
            <tbody>
              {historicalSeries.slice(0, 12).map((hs) => (
                <tr key={hs.matchId}>
                  <td style={{ fontWeight: 500 }}>{hs.tournament}</td>
                  <td>
                    {hs.teamA} vs {hs.teamB}
                  </td>
                  <td className="num mono">
                    {hs.scoreA} – {hs.scoreB}
                  </td>
                  <td className="num mono">{hs.patch}</td>
                  <td className="num mono" style={{ color: "var(--text-muted)" }}>
                    {hs.dateUtc.slice(0, 10)}
                  </td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onLoadHistoricalSeries(hs)}
                      data-testid={"load-hist-" + hs.matchId}
                    >
                      Load in Draft Room →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Data Provenance & Custom Scrim Import */}
      <div className="split-two" style={{ borderBottom: "none", marginTop: 12 }}>
        <section className="split-pane">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <h2 className="section-title">Data Sources &amp; Attribution</h2>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onVerifyDataset}
              data-testid="simulate-reload-btn"
            >
              <RefreshCw size={12} /> Verify &amp; Check Patch
            </button>
          </div>
          {verificationNote && (
            <div className="success-banner" style={{ marginTop: 12 }}>
              {verificationNote}
            </div>
          )}
          <div className="prose-list">
            <div>
              <strong>Champions:</strong> Riot Data Dragon{" "}
              <code className="mono">{dataset.metadata.ddragonVersion}</code> (
              {dataset.champions.length} champions). Riftledger isn&apos;t endorsed by Riot Games and
              doesn&apos;t reflect the views or opinions of Riot Games.
            </div>
            <div>
              <strong>Match records:</strong> {dataset.metadata.matchesSource} (
              {dataset.metadata.matchCount} games,{" "}
              {dataset.metadata.dateRangeUtc[0]?.slice(0, 10)} to{" "}
              {dataset.metadata.dateRangeUtc[1]?.slice(0, 10)}). All team win rates, objective
              averages, and champion pool counts are computed directly from these public records—no
              match statistics are fabricated.
            </div>
            <div>
              <strong>Coaching heuristics:</strong> Draft priority bans, Fearless role-pinch alerts,
              and counter-playbook notes are deterministic rules computed on top of the recorded
              match metrics.
            </div>
          </div>
        </section>

        <section className="split-pane">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <h2 className="section-title">Import Custom Scrim JSON</h2>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                style={{ display: "none" }}
                aria-label="Upload scrim JSON file"
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={12} /> Upload .json
              </button>
              {dataset.metadata.isCustomImport && (
                <button type="button" className="btn btn-sm" onClick={onResetToBundledData}>
                  <RotateCcw size={12} /> Restore Pro Data
                </button>
              )}
            </div>
          </div>

          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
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
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{importError}</span>
              </div>
            )}
            {importSuccess && <div className="success-banner">{importSuccess}</div>}
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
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
