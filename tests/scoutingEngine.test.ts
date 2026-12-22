import { describe, expect, it } from "vitest";
import { loadBundledDataset, validateCustomMatchesJson } from "../src/data/dataLoader";
import {
  computeLeagueBaseline,
  computeTeamMacroProfile,
  getAvailableTeams,
  groupHistoricalSeries,
} from "../src/engine/scoutingEngine";

describe("Macro Scouting Engine & Dataset Validation", () => {
  const dataset = loadBundledDataset();

  it("loads verified Riot Data Dragon champions and real 2026 Leaguepedia pro matches", () => {
    expect(dataset.champions.length).toBeGreaterThanOrEqual(165);
    expect(dataset.matches.length).toBe(400);
    expect(dataset.metadata.ddragonVersion).toBeTruthy();
  });

  it("computes real macro profiles for Cloud9, FlyQuest, T1, and Gen.G", () => {
    const baseline = computeLeagueBaseline(dataset.matches);
    const teams = getAvailableTeams(dataset.matches, dataset.metadata.featuredTeams);
    expect(teams).toContain("Cloud9");
    expect(teams).toContain("T1");

    const c9 = computeTeamMacroProfile("Cloud9", dataset.matches, baseline);
    expect(c9.games).toBeGreaterThan(20);
    expect(c9.winRate).toBeGreaterThanOrEqual(0);
    expect(c9.winRate).toBeLessThanOrEqual(100);
    expect(c9.roleDepth).toHaveLength(5);
    expect(c9.counterPlaybook.length).toBeGreaterThan(0);
  });

  it("groups multi-game pro series from Leaguepedia matchIds", () => {
    const hist = groupHistoricalSeries(dataset.matches);
    expect(hist.length).toBeGreaterThan(10);
    expect(hist[0]!.games.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects invalid JSON and unknown champion IDs in custom scrim import", () => {
    const badSyntax = validateCustomMatchesJson("{not json", dataset);
    expect(badSyntax.ok).toBe(false);

    const badChamp = validateCustomMatchesJson(
      JSON.stringify([
        {
          blueTeam: "Alpha",
          redTeam: "Beta",
          winner: "blue",
          bluePicks: ["FakeChamp", "Vi", "Orianna", "Ezreal", "Bard"],
          redPicks: ["Gnar", "Nocturne", "Akali", "Kaisa", "Rell"],
        },
      ]),
      dataset
    );
    expect(badChamp.ok).toBe(false);
    if (!badChamp.ok) {
      expect(badChamp.error).toContain("FakeChamp");
    }

    const valid = validateCustomMatchesJson(
      JSON.stringify([
        {
          blueTeam: "Alpha",
          redTeam: "Beta",
          winner: "blue",
          bluePicks: ["Jayce", "Vi", "Orianna", "Ezreal", "Bard"],
          redPicks: ["Gnar", "Nocturne", "Akali", "Kaisa", "Rell"],
        },
      ]),
      dataset
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.importedCount).toBe(1);
    }
  });
});
