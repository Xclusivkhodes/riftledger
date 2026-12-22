import { describe, expect, it } from "vitest";
import { loadBundledDataset } from "../src/data/dataLoader";
import {
  DRAFT_SEQUENCE,
  analyzeComposition,
  applyDraftSelection,
  canSelectChampion,
  createSeries,
  generateDraftPlan,
  getFearlessLockouts,
  getSeriesScore,
  getStepRecommendations,
  recordGameWinner,
  undoDraftStep,
} from "../src/engine/fearlessEngine";
import { computeLeagueBaseline, computeTeamMacroProfile } from "../src/engine/scoutingEngine";

describe("Fearless Draft Engine", () => {
  const dataset = loadBundledDataset();
  const champById = new Map(dataset.champions.map((c) => [c.id, c]));
  const baseline = computeLeagueBaseline(dataset.matches);
  const c9 = computeTeamMacroProfile("Cloud9", dataset.matches, baseline);
  const fly = computeTeamMacroProfile("FlyQuest", dataset.matches, baseline);

  it("enforces the exact 20-step official LoL tournament draft order", () => {
    expect(DRAFT_SEQUENCE).toHaveLength(20);
    expect(DRAFT_SEQUENCE[0]).toMatchObject({ action: "ban", side: "blue", phase: 1 });
    expect(DRAFT_SEQUENCE[6]).toMatchObject({ action: "pick", side: "blue", phase: 1 });
    expect(DRAFT_SEQUENCE[7]).toMatchObject({ action: "pick", side: "red", phase: 1 });
    expect(DRAFT_SEQUENCE[8]).toMatchObject({ action: "pick", side: "red", phase: 1 });
    expect(DRAFT_SEQUENCE[12]).toMatchObject({ action: "ban", side: "red", phase: 2 });
    expect(DRAFT_SEQUENCE[19]).toMatchObject({ action: "pick", side: "red", phase: 2 });
  });

  it("locks all 10 Game 1 picks in Game 2 under Hard Fearless Draft", () => {
    let series = createSeries("Cloud9", "FlyQuest", "Bo5", "hard");
    const firstTwenty = dataset.champions.slice(0, 20).map((c) => c.id);
    for (const cid of firstTwenty) {
      series = applyDraftSelection(series, 0, cid);
    }
    expect(series.games[0]!.currentStepIndex).toBe(20);

    // Record Blue win -> opens Game 2 with swapped sides
    series = recordGameWinner(series, 0, "blue", true);
    expect(series.games).toHaveLength(2);
    expect(series.activeGameIndex).toBe(1);
    expect(series.games[1]!.blueTeam).toBe("FlyQuest");
    expect(series.games[1]!.redTeam).toBe("Cloud9");
    expect(getSeriesScore(series)).toEqual({ teamA: 1, teamB: 0 });

    const lockouts = getFearlessLockouts(series, 1);
    expect(lockouts.size).toBe(10);

    const g1BluePick1 = series.games[0]!.bluePicks[0]!;
    const check = canSelectChampion(series, 1, g1BluePick1);
    expect(check.allowed).toBe(false);
    expect(check.reason).toContain("Fearless Locked");
  });

  it("allows Soft Fearless to lock only the acting team's previous picks", () => {
    let series = createSeries("Cloud9", "FlyQuest", "Bo3", "soft");
    for (let i = 0; i < 20; i++) {
      series = applyDraftSelection(series, 0, dataset.champions[i]!.id);
    }
    series = recordGameWinner(series, 0, "blue", true);
    // Game 2 Blue Team is FlyQuest
    const c9Lockouts = getFearlessLockouts(series, 1, "Cloud9");
    const flyLockouts = getFearlessLockouts(series, 1, "FlyQuest");
    expect(c9Lockouts.size).toBe(5);
    expect(flyLockouts.size).toBe(5);
  });

  it("supports undo and prevents duplicate picks in the same game", () => {
    let series = createSeries("Cloud9", "FlyQuest", "Bo3", "hard");
    const cid = dataset.champions[0]!.id;
    series = applyDraftSelection(series, 0, cid);
    expect(series.games[0]!.currentStepIndex).toBe(1);
    expect(canSelectChampion(series, 0, cid).allowed).toBe(false);

    series = undoDraftStep(series, 0);
    expect(series.games[0]!.currentStepIndex).toBe(0);
    expect(canSelectChampion(series, 0, cid).allowed).toBe(true);
  });

  it("generates tactical recommendations, draft plans, and damage-skew warnings", () => {
    const series = createSeries("Cloud9", "FlyQuest", "Bo5", "hard");
    const recs = getStepRecommendations(series, 0, dataset.champions, champById, c9, fly);
    expect(recs.length).toBeGreaterThan(0);

    const plan = generateDraftPlan(series, 0, "blue", c9, fly, champById);
    expect(plan.priorityBans.length).toBeGreaterThan(0);
    expect(plan.macroDirectives.length).toBeGreaterThan(0);

    const pureAdIds = dataset.champions.filter((c) => c.damageType === "AD").slice(0, 4).map((c) => c.id);
    const comp = analyzeComposition(pureAdIds, champById);
    expect(comp.adCount).toBe(4);
    expect(comp.warnings.length).toBeGreaterThan(0);
  });
});
