export type PlayerCategory = "GOL" | "DEF" | "MID" | "ATT";

export type Position =
  | "GOL"
  | "LD"
  | "ZAG"
  | "LE"
  | "MD"
  | "MEI"
  | "ME"
  | "PD"
  | "CA"
  | "PE";

export type GameMode = "classico" | "almanaque";

export type EraMode = "ucl" | "european-cup";

export type FormationId =
  | "4-3-3"
  | "4-4-2"
  | "4-2-3-1"
  | "4-2-4"
  | "3-5-2"
  | "5-3-2"
  | "4-5-1"
  | "3-4-3";

export interface SquadPlayer {
  playerId: string;
  name: string;
  club: string;
  season: number;
  positions: Position[];
  category?: PlayerCategory;
  number: number;
  force: number;
  legend?: boolean;
}

export interface SquadFile {
  club: string;
  season: number;
  name: string;
  squad: SquadPlayer[];
}

export interface SquadIndexEntry {
  club: string;
  season: number;
  slug: string;
  name: string;
  /** false when every player in the squad is unrated (default force). */
  rated?: boolean;
}

export interface FormationSlot {
  pos: Position;
  label: string;
}

export interface DrawPair {
  club: string;
  season: number;
}

export interface DraftState {
  formation: FormationId;
  mode: GameMode;
  slots: FormationSlot[];
  filled: (SquadPlayer | null)[];
  usedPlayerIds: string[];
  rerollsLeft: number;
}

export interface GameState {
  seed: string;
  rollIndex: number;
  rerollNo: number;
  draft: DraftState;
  current: DrawPair | null;
  recent: DrawPair[];
}

export type GameAction =
  | { type: "roll"; dataset: SquadIndexEntry[] }
  | { type: "reroll"; axis: "club" | "season"; dataset: SquadIndexEntry[] }
  | { type: "choose"; player: SquadPlayer; slot: number }
  | { type: "move"; from: number; to: number }
  | { type: "restart"; seed: string; opts: GameOptions };

export interface GameOptions {
  formation: FormationId;
  mode: GameMode;
}

export interface TeamRatings {
  attack: number;
  defense: number;
  overall: number;
}

export type MatchOutcome = "V" | "E" | "D";

export interface ShootoutKick {
  taker: string;
  scored: boolean;
}

export interface Shootout {
  teamScore: number;
  oppScore: number;
  kicks: ShootoutKick[];
}

export interface MatchGoal {
  minute: number;
  /** true if scored by the player's team, false if conceded. */
  team: boolean;
  player?: string;
}

export interface MatchResult {
  phase: string;
  round: string;
  opp: string;
  oppOverall: number;
  gf: number;
  ga: number;
  outcome: MatchOutcome;
  advanced: boolean;
  penalties?: boolean;
  oppClub: string;
  oppSeason: number;
  goals: MatchGoal[];
  shootout?: Shootout;
  /** Aggregate / advancement summary, shown on the deciding leg of a tie. */
  note?: string;
}

export interface SimResult {
  record: string;
  champion: boolean;
  perfect: boolean;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  games: number;
  campaign: MatchResult[];
  badge: string | null;
  teamOvr: number;
  exitRound: string | null;
  leagueRank: number;
  leaguePoints: number;
}
