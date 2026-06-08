import type { Position } from "./types";

/** Internal squad codes → readable labels */
export const POSITION_LABELS: Record<Position, string> = {
  GOL: "GK",
  LD: "RB",
  ZAG: "CB",
  LE: "LB",
  MD: "RM",
  MEI: "CM",
  ME: "LM",
  PD: "RW",
  CA: "ST",
  PE: "LW",
};

export function positionLabel(pos: Position | string): string {
  return POSITION_LABELS[pos as Position] ?? pos;
}

export function formatPlayerPositions(positions: Position[]): string {
  return positions.map(positionLabel).join(" · ");
}
