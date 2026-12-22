import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { validateCustomMatchesJson } from "./data/matchUtils";
import {
  computeLeagueBaseline,
  computeTeamMacroProfile,
  getAvailableTeams,
  groupHistoricalSeries,
} from "./engine/scoutingEngine";
import {
  DRAFT_SEQUENCE,
  applyDraftSelection,
  createEmptyGame,
  createSeries,
  getStepRecommendations,
  recordGameWinner,
  undoDraftStep,
} from "./engine/fearlessEngine";
import {
  DatasetPayload,
  DraftFormat,
  DraftGame,
  DraftSeries,
  FearlessMode,
  HistoricalSeriesSummary,
  Side,
} from "./types/domain";
import { AppView, ThemePreference, TopNav } from "./components/TopNav";
import { DraftRoom } from "./components/DraftRoom";

const MacroScouting = lazy(() =>
  import("./components/MacroScouting").then((m) => ({ default: m.MacroScouting }))
);
const SeriesDataView = lazy(() =>
  import("./components/SeriesDataView").then((m) => ({ default: m.SeriesDataView }))
);

function getSystemTheme(): "light" | "dark" {
  if (typeof window === "undefined" || !window.matchMedia) return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getStoredTheme(): ThemePreference {
  try {
    const raw = localStorage.getItem("riftledger-theme");
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // ignore storage errors
  }
  return "system";
}

export function App() {
  const [bundled, setBundled] = useState<DatasetPayload | null>(null);
  const [dataset, setDataset] = useState<DatasetPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [verificationNote, setVerificationNote] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>("draft");

  const [themePref, setThemePref] = useState<ThemePreference>(getStoredTheme);
  const [systemTheme, setSystemTheme] = useState<"light" | "dark">(getSystemTheme);
  const resolvedTheme = themePref === "system" ? systemTheme : themePref;

  const [series, setSeries] = useState<DraftSeries | null>(null);
  const [scoutTeam, setScoutTeam] = useState<string>("Gen.G");
  const [compareTeam, setCompareTeam] = useState<string>("__baseline__");

  useEffect(() => {
    let active = true;
    import("./data/dataset.json").then((mod) => {
      if (!active) return;
      const payload = mod.default as unknown as DatasetPayload;
      const teams = getAvailableTeams(payload.matches, payload.metadata.featuredTeams);
      setBundled(payload);
      setDataset(payload);
      setSeries(createSeries(teams[0] ?? "T1", teams[1] ?? "Gen.G", "Bo5", "hard"));
      setScoutTeam(teams[1] ?? teams[0] ?? "Gen.G");
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    try {
      localStorage.setItem("riftledger-theme", themePref);
    } catch {
      // ignore storage errors
    }
  }, [themePref, resolvedTheme]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? "dark" : "light");
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const champById = useMemo(
    () => new Map((dataset?.champions ?? []).map((c) => [c.id, c])),
    [dataset]
  );

  const baseline = useMemo(
    () => (dataset ? computeLeagueBaseline(dataset.matches) : null),
    [dataset]
  );

  const availableTeams = useMemo(
    () =>
      dataset
        ? getAvailableTeams(dataset.matches, dataset.metadata.featuredTeams)
        : [],
    [dataset]
  );

  const activeGame = series ? series.games[series.activeGameIndex]! : null;

  const blueProfile = useMemo(
    () =>
      dataset && baseline && activeGame
        ? computeTeamMacroProfile(activeGame.blueTeam, dataset.matches, baseline)
        : null,
    [activeGame, dataset, baseline]
  );
  const redProfile = useMemo(
    () =>
      dataset && baseline && activeGame
        ? computeTeamMacroProfile(activeGame.redTeam, dataset.matches, baseline)
        : null,
    [activeGame, dataset, baseline]
  );
  const scoutProfile = useMemo(
    () =>
      dataset && baseline
        ? computeTeamMacroProfile(scoutTeam, dataset.matches, baseline)
        : null,
    [scoutTeam, dataset, baseline]
  );
  const compareProfile = useMemo(
    () =>
      dataset && baseline && compareTeam !== "__baseline__"
        ? computeTeamMacroProfile(compareTeam, dataset.matches, baseline)
        : null,
    [compareTeam, dataset, baseline]
  );

  const historicalSeries = useMemo(
    () => (dataset ? groupHistoricalSeries(dataset.matches) : []),
    [dataset]
  );

  const handleCycleTheme = () => {
    setThemePref((prev) =>
      prev === "system" ? "dark" : prev === "dark" ? "light" : "system"
    );
  };

  const handleSelectChampion = (championId: string) => {
    setSeries((prev) => (prev ? applyDraftSelection(prev, prev.activeGameIndex, championId) : prev));
  };

  const handleUndo = () => {
    setSeries((prev) => (prev ? undoDraftStep(prev, prev.activeGameIndex) : prev));
  };

  const handleResetGame = () => {
    setSeries((prev) => {
      if (!prev) return prev;
      const g = prev.games[prev.activeGameIndex]!;
      const nextGames = [...prev.games];
      nextGames[prev.activeGameIndex] = createEmptyGame(g.gameNumber, g.blueTeam, g.redTeam);
      return { ...prev, games: nextGames };
    });
  };

  const handleAutoDraftRemaining = () => {
    if (!dataset || !baseline) return;
    setSeries((prev) => {
      if (!prev) return prev;
      let current = prev;
      for (let safety = 0; safety < 20; safety++) {
        const g = current.games[current.activeGameIndex]!;
        if (g.currentStepIndex >= DRAFT_SEQUENCE.length) break;
        const bProf = computeTeamMacroProfile(g.blueTeam, dataset.matches, baseline);
        const rProf = computeTeamMacroProfile(g.redTeam, dataset.matches, baseline);
        const recs = getStepRecommendations(
          current,
          current.activeGameIndex,
          dataset.champions,
          champById,
          bProf,
          rProf
        );
        const pick = recs[0]?.championId;
        if (!pick) break;
        const next = applyDraftSelection(current, current.activeGameIndex, pick);
        if (next === current) break;
        current = next;
      }
      return current;
    });
  };

  const handleRecordWinner = (winner: Side) => {
    setSeries((prev) => (prev ? recordGameWinner(prev, prev.activeGameIndex, winner, true) : prev));
  };

  const handleSwapCurrentSides = () => {
    setSeries((prev) => {
      if (!prev) return prev;
      const g = prev.games[prev.activeGameIndex]!;
      const nextGames = [...prev.games];
      nextGames[prev.activeGameIndex] = {
        ...g,
        blueTeam: g.redTeam,
        redTeam: g.blueTeam,
      };
      return { ...prev, games: nextGames };
    });
  };

  const handleUpdateSeriesSettings = (patch: {
    teamA?: string;
    teamB?: string;
    format?: DraftFormat;
    fearlessMode?: FearlessMode;
  }) => {
    setSeries((prev) => {
      if (!prev) return prev;
      const nextTeamA = patch.teamA ?? prev.teamA;
      const nextTeamB = patch.teamB ?? prev.teamB;
      const nextFormat = patch.format ?? prev.format;
      const nextMode = patch.fearlessMode ?? prev.fearlessMode;
      if (patch.teamA || patch.teamB) {
        return createSeries(nextTeamA, nextTeamB, nextFormat, nextMode);
      }
      return {
        ...prev,
        format: nextFormat,
        fearlessMode: nextMode,
      };
    });
  };

  const handleLoadHistoricalSeries = (hist: HistoricalSeriesSummary) => {
    const games: DraftGame[] = hist.games.map((m, idx) => ({
      gameNumber: idx + 1,
      blueTeam: m.blueTeam,
      redTeam: m.redTeam,
      blueBans: [
        m.blueBans[0] ?? null,
        m.blueBans[1] ?? null,
        m.blueBans[2] ?? null,
        m.blueBans[3] ?? null,
        m.blueBans[4] ?? null,
      ],
      redBans: [
        m.redBans[0] ?? null,
        m.redBans[1] ?? null,
        m.redBans[2] ?? null,
        m.redBans[3] ?? null,
        m.redBans[4] ?? null,
      ],
      bluePicks: [
        m.bluePicks[0] ?? null,
        m.bluePicks[1] ?? null,
        m.bluePicks[2] ?? null,
        m.bluePicks[3] ?? null,
        m.bluePicks[4] ?? null,
      ],
      redPicks: [
        m.redPicks[0] ?? null,
        m.redPicks[1] ?? null,
        m.redPicks[2] ?? null,
        m.redPicks[3] ?? null,
        m.redPicks[4] ?? null,
      ],
      currentStepIndex: DRAFT_SEQUENCE.length,
      winner: m.winner,
      notes: m.tournament + " (Patch " + m.patch + ")",
    }));

    const last = games[games.length - 1]!;
    if (games.length < 5) {
      games.push(createEmptyGame(games.length + 1, last.redTeam, last.blueTeam));
    }

    setSeries({
      id: "hist-" + hist.matchId,
      title: hist.teamA + " vs " + hist.teamB,
      format: games.length > 3 ? "Bo5" : "Bo3",
      fearlessMode: "hard",
      teamA: hist.teamA,
      teamB: hist.teamB,
      games,
      activeGameIndex: games.length - 1,
    });
    setActiveView("draft");
  };

  const handleImportCustomJson = (raw: string) => {
    if (!bundled) return { ok: false as const, error: "Dataset still loading." };
    const res = validateCustomMatchesJson(raw, bundled);
    if (!res.ok) return res;
    setDataset(res.dataset);
    setVerificationNote(null);
    const teams = getAvailableTeams(res.dataset.matches);
    if (teams.length >= 2) {
      setSeries(createSeries(teams[0]!, teams[1]!, "Bo3", "hard"));
      setScoutTeam(teams[1]!);
    }
    return { ok: true as const, count: res.importedCount };
  };

  const handleResetToBundledData = () => {
    if (!bundled) return;
    setDataset(bundled);
    setVerificationNote(null);
    const teams = getAvailableTeams(bundled.matches, bundled.metadata.featuredTeams);
    setSeries(createSeries(teams[0] ?? "T1", teams[1] ?? "Gen.G", "Bo5", "hard"));
    setScoutTeam(teams[1] ?? "Gen.G");
  };

  const handleVerifyDataset = async () => {
    if (!dataset) return;
    setIsLoading(true);
    setVerificationNote(null);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      let liveVersion: string | null = null;
      try {
        const res = await fetch("https://ddragon.leagueoflegends.com/api/versions.json", {
          signal: controller.signal,
        });
        if (res.ok) {
          const versions = (await res.json()) as string[];
          liveVersion = versions[0] ?? null;
        }
      } catch {
        // Offline or blocked — fall back to local integrity check
      } finally {
        clearTimeout(timeout);
      }

      const validMatches = dataset.matches.filter(
        (m) => m.bluePicks.length === 5 && m.redPicks.length === 5
      ).length;
      const versionInfo = liveVersion
        ? "Latest Riot Data Dragon: " + liveVersion + " (bundled: " + dataset.metadata.ddragonVersion + ")."
        : "Offline check passed (bundled Data Dragon: " + dataset.metadata.ddragonVersion + ").";
      setVerificationNote(
        "Verified " + validMatches + "/" + dataset.matches.length + " complete match drafts. " + versionInfo
      );
    } finally {
      setIsLoading(false);
    }
  };

  const skeleton = (
    <div className="skeleton-wrap" data-testid="loading-skeleton">
      <div className="skeleton-line" style={{ width: "28%", height: 20 }} />
      <div className="skeleton-line" style={{ width: "100%", height: 56 }} />
      <div className="skeleton-line" style={{ width: "100%", height: 280 }} />
    </div>
  );

  return (
    <div className="app-shell">
      <TopNav
        activeView={activeView}
        onChangeView={setActiveView}
        themePref={themePref}
        resolvedTheme={resolvedTheme}
        onCycleTheme={handleCycleTheme}
        matchCount={dataset?.metadata.matchCount ?? 400}
        patchVersion={dataset?.metadata.ddragonVersion ?? "16.24.1"}
        isCustomImport={dataset?.metadata.isCustomImport}
      />

      <main className="main-container">
        {isLoading || !dataset || !series || !baseline || !blueProfile || !redProfile || !scoutProfile ? (
          skeleton
        ) : activeView === "draft" ? (
          <DraftRoom
            series={series}
            availableTeams={availableTeams}
            champions={dataset.champions}
            champById={champById}
            blueProfile={blueProfile}
            redProfile={redProfile}
            onSelectChampion={handleSelectChampion}
            onUndo={handleUndo}
            onAutoDraftRemaining={handleAutoDraftRemaining}
            onResetGame={handleResetGame}
            onRecordWinner={handleRecordWinner}
            onChangeGame={(idx) => setSeries((prev) => (prev ? { ...prev, activeGameIndex: idx } : prev))}
            onSwapCurrentSides={handleSwapCurrentSides}
            onUpdateSeriesSettings={handleUpdateSeriesSettings}
            onInspectTeam={(team) => {
              setScoutTeam(team);
              setActiveView("scouting");
            }}
          />
        ) : (
          <Suspense fallback={skeleton}>
            {activeView === "scouting" ? (
              <MacroScouting
                selectedTeam={scoutTeam}
                compareTeam={compareTeam}
                availableTeams={availableTeams}
                profile={scoutProfile}
                compareProfile={compareProfile}
                baseline={baseline}
                champById={champById}
                onSelectTeam={setScoutTeam}
                onSelectCompareTeam={setCompareTeam}
                onStartSeriesAgainst={(opp) => {
                  const ourTeam =
                    availableTeams.find((t) => t !== opp) ?? series.teamA;
                  setSeries(createSeries(ourTeam, opp, "Bo5", "hard"));
                  setActiveView("draft");
                }}
              />
            ) : (
              <SeriesDataView
                series={series}
                dataset={dataset}
                historicalSeries={historicalSeries}
                champById={champById}
                verificationNote={verificationNote}
                onLoadHistoricalSeries={handleLoadHistoricalSeries}
                onImportCustomJson={handleImportCustomJson}
                onResetToBundledData={handleResetToBundledData}
                onVerifyDataset={handleVerifyDataset}
              />
            )}
          </Suspense>
        )}
      </main>
    </div>
  );
}
