export type Role = "Top" | "Jungle" | "Mid" | "Bot" | "Support";

export const ROLES: readonly Role[] = ["Top", "Jungle", "Mid", "Bot", "Support"] as const;

export type Side = "blue" | "red";

export type DraftFormat = "Bo3" | "Bo5";

export type FearlessMode = "hard" | "soft" | "standard";

export type DamageType = "AD" | "AP" | "Mixed";

export interface Champion {
  id: string;
  name: string;
  title: string;
  tags: string[];
  roles: Role[];
  damageType: DamageType;
  iconUrl: string;
  proPicks: number;
  proBans: number;
  proPresence: number;
}

export interface TeamGameStats {
  kills: number;
  towers: number;
  dragons: number;
  barons: number;
  heralds: number;
  voidGrubs: number;
  gold: number;
}

export interface MatchRecord {
  gameId: string;
  matchId: string;
  tournament: string;
  patch: string;
  dateUtc: string;
  blueTeam: string;
  redTeam: string;
  winner: Side;
  durationMin: number;
  blueBans: string[];
  redBans: string[];
  bluePicks: string[];
  redPicks: string[];
  blueStats: TeamGameStats;
  redStats: TeamGameStats;
}

export interface DatasetMetadata {
  ddragonVersion: string;
  ddragonSource: string;
  matchesSource: string;
  fetchedAtUtc: string;
  matchCount: number;
  dateRangeUtc: [string, string];
  featuredTeams: string[];
  isCustomImport?: boolean;
}

export interface DatasetPayload {
  metadata: DatasetMetadata;
  champions: Champion[];
  matches: MatchRecord[];
}

export interface ChampionUsageStat {
  championId: string;
  picks: number;
  wins: number;
  winRate: number;
  roles: Partial<Record<Role, number>>;
}

export interface RolePoolDepth {
  role: Role;
  uniqueChampions: number;
  topTwoShare: number;
  topChampions: { championId: string; picks: number; winRate: number }[];
  pinchRisk: "High" | "Medium" | "Low";
}

export interface TeamMacroProfile {
  teamName: string;
  games: number;
  wins: number;
  winRate: number;
  blueGames: number;
  blueWinRate: number;
  redGames: number;
  redWinRate: number;
  avgDurationMin: number;
  fastGameWinRate: number;
  lateGameWinRate: number;
  avgKills: number;
  avgTowers: number;
  avgDragons: number;
  avgBarons: number;
  avgHeralds: number;
  avgVoidGrubs: number;
  avgGoldPerMin: number;
  topSideBiasScore: number;
  macroIdentity: string;
  macroSummary: string;
  counterPlaybook: string[];
  mostPicked: ChampionUsageStat[];
  mostBannedAgainst: { championId: string; count: number }[];
  roleDepth: RolePoolDepth[];
  recentMatches: MatchRecord[];
}

export interface DraftStep {
  index: number;
  phase: 1 | 2;
  action: "ban" | "pick";
  side: Side;
  slotIndex: number;
  label: string;
}

export interface DraftGame {
  gameNumber: number;
  blueTeam: string;
  redTeam: string;
  blueBans: (string | null)[];
  redBans: (string | null)[];
  bluePicks: (string | null)[];
  redPicks: (string | null)[];
  currentStepIndex: number;
  winner: Side | null;
  notes: string;
}

export interface DraftSeries {
  id: string;
  title: string;
  format: DraftFormat;
  fearlessMode: FearlessMode;
  teamA: string;
  teamB: string;
  games: DraftGame[];
  activeGameIndex: number;
}

export interface FearlessLockoutEntry {
  championId: string;
  gameNumber: number;
  pickedByTeam: string;
  pickedBySide: Side;
  roleHint?: Role;
}

export interface StepRecommendation {
  championId: string;
  score: number;
  tag: "Target Ban" | "Pool Pinch" | "Comfort Pick" | "Role Fill" | "Damage Balance" | "Meta Priority";
  reason: string;
}

export interface DraftPlanBrief {
  opponentTeam: string;
  ourTeam: string;
  ourSide: Side;
  gameNumber: number;
  priorityBans: { championId: string; reason: string }[];
  pinchTargetRole: RolePoolDepth | null;
  macroDirectives: string[];
  fearlessSummary: string;
}

export interface CompTelemetry {
  adCount: number;
  apCount: number;
  mixedCount: number;
  filledRoles: Role[];
  missingRoles: Role[];
  warnings: string[];
}

export interface HistoricalSeriesSummary {
  matchId: string;
  tournament: string;
  patch: string;
  dateUtc: string;
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  games: MatchRecord[];
}
