import rawDataset from "./dataset.json";
import {
  Champion,
  DatasetPayload,
  DraftSeries,
  MatchRecord,
} from "../types/domain";
import { getFearlessLockouts, getSeriesScore } from "../engine/fearlessEngine";

export function loadBundledDataset(): DatasetPayload {
  return rawDataset as unknown as DatasetPayload;
}

export function validateCustomMatchesJson(
  rawText: string,
  baseDataset: DatasetPayload
): { ok: true; dataset: DatasetPayload; importedCount: number } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: "Invalid JSON syntax. Paste a JSON array of match objects or a Riftledger export object.",
    };
  }

  const candidateMatches = Array.isArray(parsed)
    ? parsed
    : typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { matches?: unknown }).matches)
    ? (parsed as { matches: unknown[] }).matches
    : null;

  if (!candidateMatches || candidateMatches.length === 0) {
    return {
      ok: false,
      error: "No match records found. Expected a non-empty JSON array or { matches: [...] }.",
    };
  }

  const validChampIds = new Set(baseDataset.champions.map((c) => c.id));
  const validated: MatchRecord[] = [];

  for (let i = 0; i < candidateMatches.length; i++) {
    const item = candidateMatches[i] as Partial<MatchRecord>;
    if (
      !item ||
      typeof item.blueTeam !== "string" ||
      typeof item.redTeam !== "string" ||
      (item.winner !== "blue" && item.winner !== "red") ||
      !Array.isArray(item.bluePicks) ||
      !Array.isArray(item.redPicks) ||
      item.bluePicks.length !== 5 ||
      item.redPicks.length !== 5
    ) {
      return {
        ok: false,
        error:
          "Match at index " +
          i +
          ' is missing required fields (blueTeam, redTeam, winner: "blue"|"red", and 5 bluePicks/redPicks).',
      };
    }

    const unknownChamp = [...item.bluePicks, ...item.redPicks].find((id) => !validChampIds.has(id));
    if (unknownChamp) {
      return {
        ok: false,
        error: 'Match at index ' + i + ' references unknown Data Dragon champion ID "' + unknownChamp + '".',
      };
    }

    validated.push({
      gameId: typeof item.gameId === "string" ? item.gameId : "custom-" + (i + 1),
      matchId: typeof item.matchId === "string" ? item.matchId : "custom-series-" + (Math.floor(i / 3) + 1),
      tournament: typeof item.tournament === "string" ? item.tournament : "Custom Scrim Import",
      patch: typeof item.patch === "string" ? item.patch : baseDataset.metadata.ddragonVersion,
      dateUtc: typeof item.dateUtc === "string" ? item.dateUtc : new Date().toISOString(),
      blueTeam: item.blueTeam.trim(),
      redTeam: item.redTeam.trim(),
      winner: item.winner,
      durationMin: typeof item.durationMin === "number" && item.durationMin > 0 ? item.durationMin : 32,
      blueBans: Array.isArray(item.blueBans) ? item.blueBans : [],
      redBans: Array.isArray(item.redBans) ? item.redBans : [],
      bluePicks: item.bluePicks,
      redPicks: item.redPicks,
      blueStats: item.blueStats ?? {
        kills: 12,
        towers: 6,
        dragons: 2,
        barons: 1,
        heralds: 0,
        voidGrubs: 2,
        gold: 60000,
      },
      redStats: item.redStats ?? {
        kills: 12,
        towers: 6,
        dragons: 2,
        barons: 0,
        heralds: 1,
        voidGrubs: 1,
        gold: 59000,
      },
    });
  }

  return {
    ok: true,
    importedCount: validated.length,
    dataset: {
      ...baseDataset,
      metadata: {
        ...baseDataset.metadata,
        matchCount: validated.length,
        matchesSource: "Custom Imported JSON Dataset",
        isCustomImport: true,
      },
      matches: validated,
    },
  };
}

export function exportSeriesMarkdown(
  series: DraftSeries,
  champById: Map<string, Champion>
): string {
  const nameOf = (id: string | null) => (id ? champById.get(id)?.name ?? id : "—");
  const score = getSeriesScore(series);
  const lines: string[] = [
    "# Riftledger Series Draft Plan: " + series.teamA + " vs " + series.teamB,
    "",
    "- **Format:** " + series.format + " (" + series.fearlessMode.toUpperCase() + " Fearless Draft)",
    "- **Series Score:** " + series.teamA + " " + score.teamA + " – " + score.teamB + " " + series.teamB,
    "",
  ];

  series.games.forEach((g, idx) => {
    const lockouts = getFearlessLockouts(series, idx);
    lines.push("## Game " + g.gameNumber + ": " + g.blueTeam + " (Blue) vs " + g.redTeam + " (Red)");
    lines.push("- **Winner:** " + (g.winner ? (g.winner === "blue" ? g.blueTeam : g.redTeam) : "In Progress"));
    lines.push("- **Fearless Locked Entering Game:** " + lockouts.size);
    lines.push("- **Blue Bans:** " + g.blueBans.map(nameOf).join(", "));
    lines.push("- **Red Bans:** " + g.redBans.map(nameOf).join(", "));
    lines.push("- **Blue Picks:** " + g.bluePicks.map(nameOf).join(", "));
    lines.push("- **Red Picks:** " + g.redPicks.map(nameOf).join(", "));
    lines.push("");
  });

  return lines.join("\n");
}
