import type { FormationSlot, SquadPlayer, TeamRatings } from "./types";

const LINE: Record<string, "GK" | "DEF" | "MID" | "ATT"> = {
  GOL: "GK",
  LD: "DEF",
  ZAG: "DEF",
  LE: "DEF",
  MD: "MID",
  MEI: "MID",
  ME: "MID",
  PD: "ATT",
  CA: "ATT",
  PE: "ATT",
};

function lineAvg(values: number[], extra: number[], weight = 0.5): number {
  const total = values.length + extra.length * weight;
  if (total === 0) return 0;
  const sum =
    values.reduce((a, b) => a + b, 0) +
    extra.reduce((a, b) => a + b, 0) * weight;
  return Math.round(sum / total);
}

export function computeSquadOverall(squad: SquadPlayer[]): number {
  if (squad.length === 0) return 75;
  const top = [...squad].sort((a, b) => b.force - a.force).slice(0, 11);
  return Math.round(top.reduce((sum, p) => sum + p.force, 0) / top.length);
}

export function computeTeamRatings(
  slots: FormationSlot[],
  filled: (SquadPlayer | null)[]
): TeamRatings {
  const buckets: Record<"GK" | "DEF" | "MID" | "ATT", number[]> = {
    GK: [],
    DEF: [],
    MID: [],
    ATT: [],
  };

  slots.forEach((slot, i) => {
    const player = filled[i];
    if (player) buckets[LINE[slot.pos]].push(player.force);
  });

  const all = [
    ...buckets.GK,
    ...buckets.DEF,
    ...buckets.MID,
    ...buckets.ATT,
  ];

  return {
    attack: lineAvg(buckets.ATT, buckets.MID),
    defense: lineAvg([...buckets.GK, ...buckets.DEF], buckets.MID),
    overall: all.length
      ? Math.round(all.reduce((a, b) => a + b, 0) / all.length)
      : 0,
  };
}

export function canPlayerPlayPosition(
  player: SquadPlayer,
  pos: string
): boolean {
  return player.positions.includes(pos as SquadPlayer["positions"][number]);
}

export function getEligibleEmptySlots(
  player: SquadPlayer,
  slots: FormationSlot[],
  filled: (SquadPlayer | null)[]
): number[] {
  return slots
    .map((slot, i) => ({ slot, i }))
    .filter(({ slot, i }) => !filled[i] && canPlayerPlayPosition(player, slot.pos))
    .map(({ i }) => i);
}

export type PlayerPickStatus = "available" | "used" | "no-slot" | "blocked";

export function getPlayerPickStatus(
  player: SquadPlayer,
  slots: FormationSlot[],
  filled: (SquadPlayer | null)[],
  usedIds: string[],
  selectedSlot: number | null
): PlayerPickStatus {
  if (usedIds.includes(player.playerId)) return "used";

  const eligible = getEligibleEmptySlots(player, slots, filled);
  if (eligible.length === 0) return "no-slot";

  if (selectedSlot !== null) {
    const slotPos = slots[selectedSlot]?.pos;
    if (
      filled[selectedSlot] ||
      !slotPos ||
      !canPlayerPlayPosition(player, slotPos)
    ) {
      return "blocked";
    }
  }

  return "available";
}

export function getMovableSlots(
  slots: FormationSlot[],
  filled: (SquadPlayer | null)[],
  from: number
): number[] {
  const player = filled[from];
  if (!player) return [];

  const targets: number[] = [];
  slots.forEach((slot, i) => {
    if (i === from) return;
    const other = filled[i];
    if (!other) {
      // Move into an empty slot the player can fill.
      if (canPlayerPlayPosition(player, slot.pos)) targets.push(i);
      return;
    }
    // Swapping with any filled slot is always allowed — it's the user's lineup.
    // Players may end up out of position; team ratings already reflect that.
    targets.push(i);
  });
  return targets;
}
