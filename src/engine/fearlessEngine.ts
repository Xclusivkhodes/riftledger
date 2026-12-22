import {
  Champion,
  CompTelemetry,
  DraftFormat,
  DraftGame,
  DraftPlanBrief,
  DraftSeries,
  DraftStep,
  FearlessLockoutEntry,
  FearlessMode,
  ROLES,
  Role,
  Side,
  StepRecommendation,
  TeamMacroProfile,
} from "../types/domain";

export const DRAFT_SEQUENCE: readonly DraftStep[] = [
  { index: 0, phase: 1, action: "ban", side: "blue", slotIndex: 0, label: "Blue Ban 1" },
  { index: 1, phase: 1, action: "ban", side: "red", slotIndex: 0, label: "Red Ban 1" },
  { index: 2, phase: 1, action: "ban", side: "blue", slotIndex: 1, label: "Blue Ban 2" },
  { index: 3, phase: 1, action: "ban", side: "red", slotIndex: 1, label: "Red Ban 2" },
  { index: 4, phase: 1, action: "ban", side: "blue", slotIndex: 2, label: "Blue Ban 3" },
  { index: 5, phase: 1, action: "ban", side: "red", slotIndex: 2, label: "Red Ban 3" },
  { index: 6, phase: 1, action: "pick", side: "blue", slotIndex: 0, label: "Blue Pick 1 (B1)" },
  { index: 7, phase: 1, action: "pick", side: "red", slotIndex: 0, label: "Red Pick 1 (R1)" },
  { index: 8, phase: 1, action: "pick", side: "red", slotIndex: 1, label: "Red Pick 2 (R2)" },
  { index: 9, phase: 1, action: "pick", side: "blue", slotIndex: 1, label: "Blue Pick 2 (B2)" },
  { index: 10, phase: 1, action: "pick", side: "blue", slotIndex: 2, label: "Blue Pick 3 (B3)" },
  { index: 11, phase: 1, action: "pick", side: "red", slotIndex: 2, label: "Red Pick 3 (R3)" },
  { index: 12, phase: 2, action: "ban", side: "red", slotIndex: 3, label: "Red Ban 4" },
  { index: 13, phase: 2, action: "ban", side: "blue", slotIndex: 3, label: "Blue Ban 4" },
  { index: 14, phase: 2, action: "ban", side: "red", slotIndex: 4, label: "Red Ban 5" },
  { index: 15, phase: 2, action: "ban", side: "blue", slotIndex: 4, label: "Blue Ban 5" },
  { index: 16, phase: 2, action: "pick", side: "red", slotIndex: 3, label: "Red Pick 4 (R4)" },
  { index: 17, phase: 2, action: "pick", side: "blue", slotIndex: 3, label: "Blue Pick 4 (B4)" },
  { index: 18, phase: 2, action: "pick", side: "blue", slotIndex: 4, label: "Blue Pick 5 (B5)" },
  { index: 19, phase: 2, action: "pick", side: "red", slotIndex: 4, label: "Red Pick 5 (R5)" },
] as const;

export function createEmptyGame(gameNumber: number, blueTeam: string, redTeam: string): DraftGame {
  return {
    gameNumber,
    blueTeam,
    redTeam,
    blueBans: [null, null, null, null, null],
    redBans: [null, null, null, null, null],
    bluePicks: [null, null, null, null, null],
    redPicks: [null, null, null, null, null],
    currentStepIndex: 0,
    winner: null,
    notes: "",
  };
}

export function createSeries(
  teamA: string,
  teamB: string,
  format: DraftFormat = "Bo5",
  fearlessMode: FearlessMode = "hard"
): DraftSeries {
  return {
    id: "series-" + Date.now(),
    title: teamA + " vs " + teamB,
    format,
    fearlessMode,
    teamA,
    teamB,
    games: [createEmptyGame(1, teamA, teamB)],
    activeGameIndex: 0,
  };
}

export function getMaxGames(format: DraftFormat): number {
  return format === "Bo3" ? 3 : 5;
}

export function getWinsNeeded(format: DraftFormat): number {
  return format === "Bo3" ? 2 : 3;
}

export function getSeriesScore(series: DraftSeries): { teamA: number; teamB: number } {
  let teamA = 0;
  let teamB = 0;
  for (const g of series.games) {
    if (!g.winner) continue;
    const winnerName = g.winner === "blue" ? g.blueTeam : g.redTeam;
    if (winnerName === series.teamA) teamA++;
    else if (winnerName === series.teamB) teamB++;
  }
  return { teamA, teamB };
}

export function getFearlessLockouts(
  series: DraftSeries,
  gameIndex: number,
  actingTeam?: string
): Map<string, FearlessLockoutEntry> {
  const locked = new Map<string, FearlessLockoutEntry>();
  if (series.fearlessMode === "standard" || gameIndex <= 0) {
    return locked;
  }

  for (let i = 0; i < gameIndex; i++) {
    const g = series.games[i];
    if (!g) continue;

    for (let slot = 0; slot < g.bluePicks.length; slot++) {
      const cid = g.bluePicks[slot];
      if (!cid) continue;
      if (series.fearlessMode === "hard" || !actingTeam || g.blueTeam === actingTeam) {
        if (!locked.has(cid)) {
          locked.set(cid, {
            championId: cid,
            gameNumber: g.gameNumber,
            pickedByTeam: g.blueTeam,
            pickedBySide: "blue",
            roleHint: ROLES[slot],
          });
        }
      }
    }

    for (let slot = 0; slot < g.redPicks.length; slot++) {
      const cid = g.redPicks[slot];
      if (!cid) continue;
      if (series.fearlessMode === "hard" || !actingTeam || g.redTeam === actingTeam) {
        if (!locked.has(cid)) {
          locked.set(cid, {
            championId: cid,
            gameNumber: g.gameNumber,
            pickedByTeam: g.redTeam,
            pickedBySide: "red",
            roleHint: ROLES[slot],
          });
        }
      }
    }
  }

  return locked;
}

export function getUsedInCurrentGame(game: DraftGame): Set<string> {
  const used = new Set<string>();
  for (const id of [...game.blueBans, ...game.redBans, ...game.bluePicks, ...game.redPicks]) {
    if (id) used.add(id);
  }
  return used;
}

export function canSelectChampion(
  series: DraftSeries,
  gameIndex: number,
  championId: string
): { allowed: boolean; reason?: string } {
  const game = series.games[gameIndex];
  if (!game) return { allowed: false, reason: "Invalid game index." };
  const step = DRAFT_SEQUENCE[game.currentStepIndex];
  if (!step) return { allowed: false, reason: "Draft is already complete." };

  const usedInGame = getUsedInCurrentGame(game);
  if (usedInGame.has(championId)) {
    return { allowed: false, reason: "Already picked or banned in this game." };
  }

  const actingTeam = step.side === "blue" ? game.blueTeam : game.redTeam;
  const lockouts = getFearlessLockouts(series, gameIndex, actingTeam);
  const lock = lockouts.get(championId);

  if (lock) {
    if (step.action === "pick" || series.fearlessMode === "hard") {
      return {
        allowed: false,
        reason: "Fearless Locked (Game " + lock.gameNumber + " · " + lock.pickedByTeam + ")",
      };
    }
  }

  return { allowed: true };
}

export function applyDraftSelection(
  series: DraftSeries,
  gameIndex: number,
  championId: string
): DraftSeries {
  const check = canSelectChampion(series, gameIndex, championId);
  if (!check.allowed) return series;

  const game = series.games[gameIndex]!;
  const step = DRAFT_SEQUENCE[game.currentStepIndex]!;

  const nextGame: DraftGame = {
    ...game,
    blueBans: [...game.blueBans],
    redBans: [...game.redBans],
    bluePicks: [...game.bluePicks],
    redPicks: [...game.redPicks],
    currentStepIndex: game.currentStepIndex + 1,
  };

  if (step.action === "ban") {
    if (step.side === "blue") nextGame.blueBans[step.slotIndex] = championId;
    else nextGame.redBans[step.slotIndex] = championId;
  } else {
    if (step.side === "blue") nextGame.bluePicks[step.slotIndex] = championId;
    else nextGame.redPicks[step.slotIndex] = championId;
  }

  const nextGames = [...series.games];
  nextGames[gameIndex] = nextGame;
  return { ...series, games: nextGames };
}

export function undoDraftStep(series: DraftSeries, gameIndex: number): DraftSeries {
  const game = series.games[gameIndex];
  if (!game || game.currentStepIndex <= 0) return series;

  const prevStepIndex = game.currentStepIndex - 1;
  const step = DRAFT_SEQUENCE[prevStepIndex]!;
  const nextGame: DraftGame = {
    ...game,
    blueBans: [...game.blueBans],
    redBans: [...game.redBans],
    bluePicks: [...game.bluePicks],
    redPicks: [...game.redPicks],
    currentStepIndex: prevStepIndex,
    winner: null,
  };

  if (step.action === "ban") {
    if (step.side === "blue") nextGame.blueBans[step.slotIndex] = null;
    else nextGame.redBans[step.slotIndex] = null;
  } else {
    if (step.side === "blue") nextGame.bluePicks[step.slotIndex] = null;
    else nextGame.redPicks[step.slotIndex] = null;
  }

  const nextGames = [...series.games];
  nextGames[gameIndex] = nextGame;
  return { ...series, games: nextGames };
}

export function recordGameWinner(
  series: DraftSeries,
  gameIndex: number,
  winner: Side,
  swapSidesForNext = true
): DraftSeries {
  const game = series.games[gameIndex];
  if (!game) return series;

  const nextGames = [...series.games];
  nextGames[gameIndex] = { ...game, winner };

  const updatedSeries: DraftSeries = { ...series, games: nextGames };
  const score = getSeriesScore(updatedSeries);
  const winsNeeded = getWinsNeeded(series.format);
  const maxGames = getMaxGames(series.format);

  const seriesOver = score.teamA >= winsNeeded || score.teamB >= winsNeeded;
  const hasNextGame = gameIndex + 1 < nextGames.length;

  if (!seriesOver && !hasNextGame && nextGames.length < maxGames) {
    const nextBlue = swapSidesForNext ? game.redTeam : game.blueTeam;
    const nextRed = swapSidesForNext ? game.blueTeam : game.redTeam;
    nextGames.push(createEmptyGame(nextGames.length + 1, nextBlue, nextRed));
    return {
      ...updatedSeries,
      games: nextGames,
      activeGameIndex: nextGames.length - 1,
    };
  }

  return updatedSeries;
}

export function analyzeComposition(
  pickIds: (string | null)[],
  champById: Map<string, Champion>
): CompTelemetry {
  let adCount = 0;
  let apCount = 0;
  let mixedCount = 0;
  const covered = new Set<Role>();

  for (const id of pickIds) {
    if (!id) continue;
    const c = champById.get(id);
    if (!c) continue;
    if (c.damageType === "AD") adCount++;
    else if (c.damageType === "AP") apCount++;
    else mixedCount++;

    const assignRole = c.roles.find((r) => !covered.has(r)) ?? c.roles[0];
    if (assignRole) covered.add(assignRole);
  }

  const filledRoles = ROLES.filter((r) => covered.has(r));
  const missingRoles = ROLES.filter((r) => !covered.has(r));
  const warnings: string[] = [];
  const totalPicks = adCount + apCount + mixedCount;

  if (totalPicks >= 3 && apCount === 0 && mixedCount <= 1) {
    warnings.push("Heavy AD skew — opponent armor stacking becomes high value.");
  }
  if (totalPicks >= 3 && adCount === 0 && mixedCount <= 1) {
    warnings.push("Heavy AP skew — add AD threat for Baron/tower DPS.");
  }

  return {
    adCount,
    apCount,
    mixedCount,
    filledRoles,
    missingRoles,
    warnings,
  };
}

export function getRoleLockoutPressure(
  lockouts: Map<string, FearlessLockoutEntry>,
  champions: Champion[]
): { role: Role; lockedCount: number; metaPoolSize: number; lockedIds: string[] }[] {
  return ROLES.map((role) => {
    const metaChamps = champions.filter((c) => c.roles[0] === role && c.proPresence >= 10);
    const lockedIds: string[] = [];
    for (const [cid] of lockouts.entries()) {
      const c = champions.find((x) => x.id === cid);
      if (c && c.roles[0] === role) {
        lockedIds.push(cid);
      }
    }
    return {
      role,
      lockedCount: lockedIds.length,
      metaPoolSize: Math.max(metaChamps.length, 10),
      lockedIds,
    };
  });
}

export function generateDraftPlan(
  series: DraftSeries,
  gameIndex: number,
  ourSide: Side,
  ourProfile: TeamMacroProfile,
  oppProfile: TeamMacroProfile,
  champById: Map<string, Champion>
): DraftPlanBrief {
  const game = series.games[gameIndex]!;
  const lockouts = getFearlessLockouts(series, gameIndex);
  const usedInGame = getUsedInCurrentGame(game);

  const priorityBans: { championId: string; reason: string }[] = [];
  for (const stat of oppProfile.mostPicked) {
    if (lockouts.has(stat.championId) || usedInGame.has(stat.championId)) continue;
    const champ = champById.get(stat.championId);
    if (!champ) continue;
    priorityBans.push({
      championId: stat.championId,
      reason: oppProfile.teamName + " comfort (" + stat.picks + "G · " + stat.winRate + "% WR)",
    });
    if (priorityBans.length >= 3) break;
  }

  const pinchTargetRole =
    [...oppProfile.roleDepth].sort((a, b) => b.topTwoShare - a.topTwoShare)[0] ?? null;

  const macroDirectives = [...oppProfile.counterPlaybook.slice(0, 2)];
  if (pinchTargetRole && pinchTargetRole.topTwoShare >= 24) {
    macroDirectives.push(
      "Pinch " +
        oppProfile.teamName +
        "'s " +
        pinchTargetRole.role +
        " pool (" +
        pinchTargetRole.topTwoShare +
        "% concentrated in top-2 picks; " +
        pinchTargetRole.uniqueChampions +
        " unique played)."
    );
  }
  if (ourSide === "blue") {
    macroDirectives.push(
      "Blue Side B1 leverage: secure highest-presence remaining flex or power pick before " +
        oppProfile.teamName +
        " responds on R1/R2."
    );
  } else {
    macroDirectives.push(
      "Red Side R5 counter: hold a solo-lane counter-pick for R5 after forcing " +
        oppProfile.teamName +
        "'s blind pick in Phase 1."
    );
  }

  const lockedCount = lockouts.size;
  const fearlessSummary =
    lockedCount === 0
      ? "Game " +
        game.gameNumber +
        " opens with a clean pool. Track comfort picks now to pinch " +
        oppProfile.teamName +
        " in Games 2–3."
      : lockedCount +
        " champion" +
        (lockedCount === 1 ? "" : "s") +
        " permanently burned by Fearless Draft entering Game " +
        game.gameNumber +
        ". Opponent comfort options are narrowing.";

  return {
    opponentTeam: oppProfile.teamName,
    ourTeam: ourProfile.teamName,
    ourSide,
    gameNumber: game.gameNumber,
    priorityBans,
    pinchTargetRole,
    macroDirectives: macroDirectives.slice(0, 3),
    fearlessSummary,
  };
}

export function getStepRecommendations(
  series: DraftSeries,
  gameIndex: number,
  champions: Champion[],
  champById: Map<string, Champion>,
  blueProfile: TeamMacroProfile,
  redProfile: TeamMacroProfile
): StepRecommendation[] {
  const game = series.games[gameIndex];
  if (!game) return [];
  const step = DRAFT_SEQUENCE[game.currentStepIndex];
  if (!step) return [];

  const actingProfile = step.side === "blue" ? blueProfile : redProfile;
  const opponentProfile = step.side === "blue" ? redProfile : blueProfile;
  const actingPicks = step.side === "blue" ? game.bluePicks : game.redPicks;
  const comp = analyzeComposition(actingPicks, champById);

  const oppPickMap = new Map(opponentProfile.mostPicked.map((p) => [p.championId, p]));
  const ourPickMap = new Map(actingProfile.mostPicked.map((p) => [p.championId, p]));
  const oppBanMap = new Map(opponentProfile.mostBannedAgainst.map((b) => [b.championId, b.count]));

  const scored: StepRecommendation[] = [];

  for (const c of champions) {
    if (!canSelectChampion(series, gameIndex, c.id).allowed) continue;

    if (step.action === "ban") {
      const oppUsage = oppPickMap.get(c.id);
      const bannedCount = oppBanMap.get(c.id) ?? 0;
      const score =
        (oppUsage ? oppUsage.picks * 14 + oppUsage.winRate * 0.25 : 0) +
        bannedCount * 7 +
        c.proPresence * 0.15;

      if (score <= 5) continue;
      let tag: StepRecommendation["tag"] = "Meta Priority";
      let reason = "High pro presence (" + c.proPresence + " picks/bans in dataset).";

      if (oppUsage && oppUsage.picks >= 3) {
        tag = "Target Ban";
        reason = opponentProfile.teamName + " played " + oppUsage.picks + "× (" + oppUsage.winRate + "% WR).";
      } else if (bannedCount >= 4) {
        tag = "Pool Pinch";
        reason = "Banned " + bannedCount + "× against " + opponentProfile.teamName + " in pro play.";
      }

      scored.push({ championId: c.id, score, tag, reason });
    } else {
      const ourUsage = ourPickMap.get(c.id);
      const fillsMissingRole = c.roles.some((r) => comp.missingRoles.includes(r));
      if (!fillsMissingRole && comp.missingRoles.length > 0) continue;

      const needsAp = comp.adCount >= 2 && comp.apCount === 0 && c.damageType === "AP";
      const needsAd = comp.apCount >= 2 && comp.adCount === 0 && c.damageType === "AD";

      const score =
        (ourUsage ? ourUsage.picks * 13 + ourUsage.winRate * 0.2 : 0) +
        c.proPresence * 0.22 +
        (needsAp || needsAd ? 24 : 0) +
        (c.roles.length > 1 ? 8 : 0);

      let tag: StepRecommendation["tag"] = "Role Fill";
      let reason = "Fills " + c.roles[0] + " (" + c.proPresence + " pro presence).";

      if (ourUsage && ourUsage.picks >= 3) {
        tag = "Comfort Pick";
        reason =
          actingProfile.teamName +
          " comfort: " +
          ourUsage.picks +
          "G · " +
          ourUsage.winRate +
          "% WR (" +
          c.roles[0] +
          ").";
      } else if (needsAp) {
        tag = "Damage Balance";
        reason = "Balances AD-heavy comp with AP " + c.roles[0] + " threat.";
      } else if (needsAd) {
        tag = "Damage Balance";
        reason = "Balances AP-heavy comp with AD " + c.roles[0] + " DPS.";
      }

      scored.push({ championId: c.id, score, tag, reason });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 4);
}
