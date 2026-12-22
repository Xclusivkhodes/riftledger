import {
  ChampionUsageStat,
  HistoricalSeriesSummary,
  MatchRecord,
  ROLES,
  Role,
  RolePoolDepth,
  TeamMacroProfile,
} from "../types/domain";

export interface LeagueBaseline {
  avgDurationMin: number;
  avgKills: number;
  avgTowers: number;
  avgDragons: number;
  avgBarons: number;
  avgHeralds: number;
  avgVoidGrubs: number;
  avgGoldPerMin: number;
}

export function computeLeagueBaseline(matches: MatchRecord[]): LeagueBaseline {
  if (matches.length === 0) {
    return {
      avgDurationMin: 32,
      avgKills: 13,
      avgTowers: 6,
      avgDragons: 2.3,
      avgBarons: 0.7,
      avgHeralds: 0.5,
      avgVoidGrubs: 1.5,
      avgGoldPerMin: 1850,
    };
  }

  let dur = 0;
  let kills = 0;
  let towers = 0;
  let dragons = 0;
  let barons = 0;
  let heralds = 0;
  let grubs = 0;
  let gpm = 0;
  const sideEntries = matches.length * 2;

  for (const m of matches) {
    const safeDur = Math.max(m.durationMin, 1);
    dur += m.durationMin;
    kills += m.blueStats.kills + m.redStats.kills;
    towers += m.blueStats.towers + m.redStats.towers;
    dragons += m.blueStats.dragons + m.redStats.dragons;
    barons += m.blueStats.barons + m.redStats.barons;
    heralds += m.blueStats.heralds + m.redStats.heralds;
    grubs += m.blueStats.voidGrubs + m.redStats.voidGrubs;
    gpm += m.blueStats.gold / safeDur + m.redStats.gold / safeDur;
  }

  return {
    avgDurationMin: Number((dur / matches.length).toFixed(1)),
    avgKills: Number((kills / sideEntries).toFixed(1)),
    avgTowers: Number((towers / sideEntries).toFixed(1)),
    avgDragons: Number((dragons / sideEntries).toFixed(2)),
    avgBarons: Number((barons / sideEntries).toFixed(2)),
    avgHeralds: Number((heralds / sideEntries).toFixed(2)),
    avgVoidGrubs: Number((grubs / sideEntries).toFixed(2)),
    avgGoldPerMin: Math.round(gpm / sideEntries),
  };
}

export function getAvailableTeams(matches: MatchRecord[], featured: string[] = []): string[] {
  const counts = new Map<string, number>();
  for (const m of matches) {
    counts.set(m.blueTeam, (counts.get(m.blueTeam) ?? 0) + 1);
    counts.set(m.redTeam, (counts.get(m.redTeam) ?? 0) + 1);
  }
  const featuredSet = new Set(featured);
  return [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => {
      const aFeat = featuredSet.has(a[0]) ? 1 : 0;
      const bFeat = featuredSet.has(b[0]) ? 1 : 0;
      if (aFeat !== bFeat) return bFeat - aFeat;
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    })
    .map(([name]) => name);
}

export function computeTeamMacroProfile(
  teamName: string,
  matches: MatchRecord[],
  baseline?: LeagueBaseline
): TeamMacroProfile {
  const base = baseline ?? computeLeagueBaseline(matches);
  const teamMatches = matches.filter((m) => m.blueTeam === teamName || m.redTeam === teamName);

  if (teamMatches.length === 0) {
    return {
      teamName,
      games: 0,
      wins: 0,
      winRate: 0,
      blueGames: 0,
      blueWinRate: 0,
      redGames: 0,
      redWinRate: 0,
      avgDurationMin: 0,
      fastGameWinRate: 0,
      lateGameWinRate: 0,
      avgKills: 0,
      avgTowers: 0,
      avgDragons: 0,
      avgBarons: 0,
      avgHeralds: 0,
      avgVoidGrubs: 0,
      avgGoldPerMin: 0,
      topSideBiasScore: 0,
      macroIdentity: "No Data",
      macroSummary: "No recorded matches found for this team in the active dataset.",
      counterPlaybook: ["Import match records or select a team with recorded games."],
      mostPicked: [],
      mostBannedAgainst: [],
      roleDepth: ROLES.map((role) => ({
        role,
        uniqueChampions: 0,
        topTwoShare: 0,
        topChampions: [],
        pinchRisk: "Low",
      })),
      recentMatches: [],
    };
  }

  let wins = 0;
  let blueGames = 0;
  let blueWins = 0;
  let redGames = 0;
  let redWins = 0;
  let durSum = 0;
  let fastGames = 0;
  let fastWins = 0;
  let lateGames = 0;
  let lateWins = 0;
  let kills = 0;
  let towers = 0;
  let dragons = 0;
  let barons = 0;
  let heralds = 0;
  let grubs = 0;
  let gpmSum = 0;

  const pickMap = new Map<string, { picks: number; wins: number; roles: Partial<Record<Role, number>> }>();
  const bannedAgainstMap = new Map<string, number>();
  const roleChampMap: Record<Role, Map<string, { picks: number; wins: number }>> = {
    Top: new Map(),
    Jungle: new Map(),
    Mid: new Map(),
    Bot: new Map(),
    Support: new Map(),
  };

  for (const m of teamMatches) {
    const isBlue = m.blueTeam === teamName;
    const won = (isBlue && m.winner === "blue") || (!isBlue && m.winner === "red");
    const stats = isBlue ? m.blueStats : m.redStats;
    const picks = isBlue ? m.bluePicks : m.redPicks;
    const oppBans = isBlue ? m.redBans : m.blueBans;

    if (won) wins++;
    if (isBlue) {
      blueGames++;
      if (won) blueWins++;
    } else {
      redGames++;
      if (won) redWins++;
    }

    durSum += m.durationMin;
    if (m.durationMin < 31) {
      fastGames++;
      if (won) fastWins++;
    } else if (m.durationMin >= 35) {
      lateGames++;
      if (won) lateWins++;
    }

    kills += stats.kills;
    towers += stats.towers;
    dragons += stats.dragons;
    barons += stats.barons;
    heralds += stats.heralds;
    grubs += stats.voidGrubs;
    gpmSum += stats.gold / Math.max(m.durationMin, 1);

    for (let i = 0; i < Math.min(picks.length, 5); i++) {
      const cid = picks[i]!;
      const role = ROLES[i]!;
      const entry = pickMap.get(cid) ?? { picks: 0, wins: 0, roles: {} };
      entry.picks++;
      if (won) entry.wins++;
      entry.roles[role] = (entry.roles[role] ?? 0) + 1;
      pickMap.set(cid, entry);

      const rc = roleChampMap[role].get(cid) ?? { picks: 0, wins: 0 };
      rc.picks++;
      if (won) rc.wins++;
      roleChampMap[role].set(cid, rc);
    }

    for (const bid of oppBans) {
      bannedAgainstMap.set(bid, (bannedAgainstMap.get(bid) ?? 0) + 1);
    }
  }

  const n = teamMatches.length;
  const avgDurationMin = Number((durSum / n).toFixed(1));
  const avgKills = Number((kills / n).toFixed(1));
  const avgTowers = Number((towers / n).toFixed(1));
  const avgDragons = Number((dragons / n).toFixed(2));
  const avgBarons = Number((barons / n).toFixed(2));
  const avgHeralds = Number((heralds / n).toFixed(2));
  const avgVoidGrubs = Number((grubs / n).toFixed(2));
  const avgGoldPerMin = Math.round(gpmSum / n);
  const winRate = Math.round((wins / n) * 100);
  const blueWinRate = blueGames > 0 ? Math.round((blueWins / blueGames) * 100) : 0;
  const redWinRate = redGames > 0 ? Math.round((redWins / redGames) * 100) : 0;
  const fastGameWinRate = fastGames > 0 ? Math.round((fastWins / fastGames) * 100) : winRate;
  const lateGameWinRate = lateGames > 0 ? Math.round((lateWins / lateGames) * 100) : winRate;

  const topDelta = (avgVoidGrubs - base.avgVoidGrubs) + (avgHeralds - base.avgHeralds) * 1.5;
  const botDelta = (avgDragons - base.avgDragons) * 1.1;
  const topSideBiasScore = Number((topDelta - botDelta).toFixed(2));

  let macroIdentity = "Balanced Objective Control";
  if (topSideBiasScore >= 0.35 && avgDurationMin <= base.avgDurationMin) {
    macroIdentity = "Top-Side Tempo & Siege";
  } else if (avgDragons >= base.avgDragons + 0.25 && avgDurationMin >= base.avgDurationMin) {
    macroIdentity = "Dragon-Stacking Scaling";
  } else if (avgKills >= base.avgKills + 1.5 && avgDurationMin < base.avgDurationMin) {
    macroIdentity = "High-Tempo Skirmish";
  } else if (avgBarons >= base.avgBarons + 0.15 && lateGameWinRate >= 55) {
    macroIdentity = "Late-Game Baron Execution";
  }

  const sideDiff = blueWinRate - redWinRate;
  const sideNote =
    Math.abs(sideDiff) >= 12
      ? sideDiff > 0
        ? "Strong Blue Side bias (" + blueWinRate + "% Blue vs " + redWinRate + "% Red)."
        : "Thrives on Red Side counter-pick (" + redWinRate + "% Red vs " + blueWinRate + "% Blue)."
      : "Balanced across sides (" + blueWinRate + "% Blue, " + redWinRate + "% Red).";

  const macroSummary =
    teamName +
    " averages " +
    avgDurationMin +
    "m games (" +
    winRate +
    "% WR over " +
    n +
    " recorded games), securing " +
    avgDragons +
    " dragons, " +
    avgVoidGrubs +
    " voidgrubs, and " +
    avgTowers +
    " towers per game. " +
    sideNote;

  const counterPlaybook: string[] = [];
  if (avgVoidGrubs > base.avgVoidGrubs + 0.15) {
    counterPlaybook.push(
      "Contest Top-side 6-minute Voidgrubs: " +
        teamName +
        " averages " +
        avgVoidGrubs +
        "/game vs " +
        base.avgVoidGrubs +
        " baseline — draft strong Top/Jungle 2v2 priority."
    );
  }
  if (avgDragons > base.avgDragons + 0.2) {
    counterPlaybook.push(
      "Disrupt early Dragon stacking (" +
        avgDragons +
        "/game): force cross-map Herald/plates or draft Bot lane push priority to deny soul setup."
    );
  }
  if (sideDiff >= 12) {
    counterPlaybook.push(
      "Deny Blue Side comfort: " +
        teamName +
        " drops from " +
        blueWinRate +
        "% WR on Blue to " +
        redWinRate +
        "% on Red — prioritize Blue Side selection after losses."
    );
  } else if (sideDiff <= -12) {
    counterPlaybook.push(
      "Beware Red Side R5 counter-picks (" +
        redWinRate +
        "% Red WR): protect your solo-lane blind picks with flex champions in Phase 1."
    );
  }
  if (avgDurationMin >= base.avgDurationMin + 1.2 || lateGameWinRate >= fastGameWinRate + 15) {
    counterPlaybook.push(
      "Accelerate tempo before 30m: " +
        teamName +
        " wins " +
        lateGameWinRate +
        "% of 35m+ games — draft early skirmish and Baron-bait engage."
    );
  } else {
    counterPlaybook.push(
      "Stabilize early lanes (" +
        avgDurationMin +
        "m avg length): absorb early skirmishes with waveclear Mid/Bot to out-scale past 25 minutes."
    );
  }

  const mostPicked: ChampionUsageStat[] = [...pickMap.entries()]
    .map(([championId, v]) => ({
      championId,
      picks: v.picks,
      wins: v.wins,
      winRate: Math.round((v.wins / v.picks) * 100),
      roles: v.roles,
    }))
    .sort((a, b) => b.picks - a.picks || b.winRate - a.winRate);

  const mostBannedAgainst = [...bannedAgainstMap.entries()]
    .map(([championId, count]) => ({ championId, count }))
    .sort((a, b) => b.count - a.count);

  const roleDepth: RolePoolDepth[] = ROLES.map((role) => {
    const entries = [...roleChampMap[role].entries()]
      .map(([championId, v]) => ({
        championId,
        picks: v.picks,
        winRate: Math.round((v.wins / v.picks) * 100),
      }))
      .sort((a, b) => b.picks - a.picks || b.winRate - a.winRate);

    const topTwoPicks = (entries[0]?.picks ?? 0) + (entries[1]?.picks ?? 0);
    const topTwoShare = n > 0 ? Math.round((topTwoPicks / n) * 100) : 0;
    const pinchRisk: "High" | "Medium" | "Low" =
      topTwoShare >= 36 || entries.length <= 7
        ? "High"
        : topTwoShare >= 24 || entries.length <= 12
        ? "Medium"
        : "Low";

    return {
      role,
      uniqueChampions: entries.length,
      topTwoShare,
      topChampions: entries.slice(0, 5),
      pinchRisk,
    };
  });

  return {
    teamName,
    games: n,
    wins,
    winRate,
    blueGames,
    blueWinRate,
    redGames,
    redWinRate,
    avgDurationMin,
    fastGameWinRate,
    lateGameWinRate,
    avgKills,
    avgTowers,
    avgDragons,
    avgBarons,
    avgHeralds,
    avgVoidGrubs,
    avgGoldPerMin,
    topSideBiasScore,
    macroIdentity,
    macroSummary,
    counterPlaybook: counterPlaybook.slice(0, 4),
    mostPicked: mostPicked.slice(0, 12),
    mostBannedAgainst: mostBannedAgainst.slice(0, 10),
    roleDepth,
    recentMatches: teamMatches.slice(0, 10),
  };
}

export function groupHistoricalSeries(matches: MatchRecord[]): HistoricalSeriesSummary[] {
  const byMatch = new Map<string, MatchRecord[]>();
  for (const m of matches) {
    const list = byMatch.get(m.matchId) ?? [];
    list.push(m);
    byMatch.set(m.matchId, list);
  }

  const summaries: HistoricalSeriesSummary[] = [];
  for (const [matchId, games] of byMatch.entries()) {
    if (games.length < 2) continue;
    const sorted = [...games].sort((a, b) => a.dateUtc.localeCompare(b.dateUtc));
    const first = sorted[0]!;
    const teamA = first.blueTeam;
    const teamB = first.redTeam;
    let scoreA = 0;
    let scoreB = 0;
    for (const g of sorted) {
      const winnerTeam = g.winner === "blue" ? g.blueTeam : g.redTeam;
      if (winnerTeam === teamA) scoreA++;
      else if (winnerTeam === teamB) scoreB++;
    }
    summaries.push({
      matchId,
      tournament: first.tournament,
      patch: first.patch,
      dateUtc: sorted[sorted.length - 1]!.dateUtc,
      teamA,
      teamB,
      scoreA,
      scoreB,
      games: sorted,
    });
  }

  return summaries.sort((a, b) => b.dateUtc.localeCompare(a.dateUtc));
}
