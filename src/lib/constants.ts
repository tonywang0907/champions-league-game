import type { EraMode, FormationId, FormationSlot, GameMode } from "./types";

export const CHAMPIONS_LEAGUE_START = 1993;
export const CHAMPIONS_LEAGUE_END = 2026;

// Formations + slot positions, adapted from 7a0's "equilibrado" layouts.
// Central-midfield slots all use pos "MEI" (our only central-mid code, which
// every midfielder carries) while keeping descriptive labels (DM/CM/AM).
export const FORMATIONS: Record<FormationId, FormationSlot[]> = {
  "4-3-3": [
    { pos: "GOL", label: "GK" },
    { pos: "LD", label: "RB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "LE", label: "LB" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "CM" },
    { pos: "MEI", label: "AM" },
    { pos: "PD", label: "RW" },
    { pos: "CA", label: "ST" },
    { pos: "PE", label: "LW" },
  ],
  "4-4-2": [
    { pos: "GOL", label: "GK" },
    { pos: "LD", label: "RB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "LE", label: "LB" },
    { pos: "MD", label: "RM" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "CM" },
    { pos: "ME", label: "LM" },
    { pos: "CA", label: "ST" },
    { pos: "CA", label: "ST" },
  ],
  "4-2-3-1": [
    { pos: "GOL", label: "GK" },
    { pos: "LD", label: "RB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "LE", label: "LB" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "CM" },
    { pos: "PE", label: "LW" },
    { pos: "MEI", label: "AM" },
    { pos: "PD", label: "RW" },
    { pos: "CA", label: "ST" },
  ],
  "4-2-4": [
    { pos: "GOL", label: "GK" },
    { pos: "LD", label: "RB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "LE", label: "LB" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "CM" },
    { pos: "PE", label: "LW" },
    { pos: "CA", label: "ST" },
    { pos: "CA", label: "ST" },
    { pos: "PD", label: "RW" },
  ],
  "3-5-2": [
    { pos: "GOL", label: "GK" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ME", label: "LM" },
    { pos: "MEI", label: "CM" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "CM" },
    { pos: "MD", label: "RM" },
    { pos: "CA", label: "ST" },
    { pos: "CA", label: "ST" },
  ],
  "5-3-2": [
    { pos: "GOL", label: "GK" },
    { pos: "LE", label: "LB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "LD", label: "RB" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "CM" },
    { pos: "MEI", label: "AM" },
    { pos: "CA", label: "ST" },
    { pos: "CA", label: "ST" },
  ],
  "4-5-1": [
    { pos: "GOL", label: "GK" },
    { pos: "LD", label: "RB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "LE", label: "LB" },
    { pos: "MD", label: "RM" },
    { pos: "MEI", label: "CM" },
    { pos: "MEI", label: "DM" },
    { pos: "MEI", label: "AM" },
    { pos: "ME", label: "LM" },
    { pos: "CA", label: "ST" },
  ],
  "3-4-3": [
    { pos: "GOL", label: "GK" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ZAG", label: "CB" },
    { pos: "ME", label: "LM" },
    { pos: "MEI", label: "CM" },
    { pos: "MEI", label: "CM" },
    { pos: "MD", label: "RM" },
    { pos: "PE", label: "LW" },
    { pos: "CA", label: "ST" },
    { pos: "PD", label: "RW" },
  ],
};

export const FORMATION_IDS = Object.keys(FORMATIONS) as FormationId[];

export const ERA_CONFIG: Record<
  EraMode,
  { label: string; range: string; kicker: string; hint: string }
> = {
  ucl: {
    label: "Champions League",
    range: "1993 to 2026",
    kicker: "Champions League, 1993 to 2026",
    hint: "Round of 16 teams from 2004; quarter-finalists before that.",
  },
  "european-cup": {
    label: "European Cup",
    range: "1955 to 1991",
    kicker: "European Cup, 1955 to 1991",
    hint: "The original format.",
  },
};

export const MODE_CONFIG: Record<
  GameMode,
  { rerolls: number; label: string; hint: string }
> = {
  classico: {
    rerolls: 3,
    label: "Classic",
    hint: "Ratings shown while you draft.",
  },
  almanaque: {
    rerolls: 2,
    label: "From memory",
    hint: "Ratings hidden. Trust your knowledge.",
  },
};

export const CLUB_COLORS: Record<string, [string, string]> = {
  RMA: ["#FEBE10", "#00529F"],
  BAR: ["#A50044", "#004D98"],
  LIV: ["#C8102E", "#00B2A9"],
  MCI: ["#6CABDD", "#1C2C5B"],
  BAY: ["#DC052D", "#0066B2"],
  CHE: ["#034694", "#FFFFFF"],
  MIL: ["#FB090B", "#000000"],
  INT: ["#010E80", "#000000"],
  PSG: ["#004170", "#DA291C"],
  JUV: ["#000000", "#FFFFFF"],
  ATM: ["#CB3524", "#272E61"],
  BVB: ["#FDE100", "#000000"],
  ARS: ["#EF0107", "#FFFFFF"],
  MUN: ["#DA291C", "#FBE122"],
  BEN: ["#E30613", "#FFFFFF"],
  CEL: ["#018749", "#FFFFFF"],
  AJA: ["#D2122E", "#FFFFFF"],
  NFO: ["#DD0000", "#FFFFFF"],
  PSV: ["#ED1C24", "#FFFFFF"],
  RSB: ["#C4122E", "#FFFFFF"],
  MAR: ["#2FAEE0", "#FFFFFF"],
  POR: ["#003DA5", "#FFFFFF"],
};

// Modern Champions League format (Swiss model, 2024/25 onward):
// 8-game league phase, then two-legged knockouts and a one-off final.
// Top 8 go straight to the round of 16 (15 games to win the title).
// Teams 9th to 24th play an extra two-legged knockout playoff (17 games).
export const TOURNAMENT = {
  league: {
    // One opponent per matchday, increasing in strength.
    opponents: [73, 76, 78, 80, 82, 84, 86, 88],
    top8Points: 16,
    top24Points: 8,
  },
  knockout: [
    { key: "PO", round: "Knockout playoff", overall: 84, playoffOnly: true },
    { key: "R16", round: "Round of 16", overall: 85 },
    { key: "QF", round: "Quarter-final", overall: 88 },
    { key: "SF", round: "Semi-final", overall: 90 },
  ],
  final: { round: "Final", overall: 92 },
  model: { baseLambda: 1.4, slope: 0.08, minLambda: 0.15, maxLambda: 5 },
  badge: { dominantGD: 25 },
};
