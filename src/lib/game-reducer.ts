import { FORMATIONS, MODE_CONFIG } from "./constants";
import { makeRng, pick } from "./rng";
import { canPlayerPlayPosition, getMovableSlots } from "./team-stats";
import type {
  DrawPair,
  GameAction,
  GameOptions,
  GameState,
  SquadIndexEntry,
  SquadPlayer,
} from "./types";

export function pairKey(p: DrawPair): string {
  return `${p.club}:${p.season}`;
}

export function clubsForSeason(
  dataset: SquadIndexEntry[],
  season: number
): string[] {
  return dataset.filter((d) => d.season === season).map((d) => d.club);
}

export function seasonsForClub(
  dataset: SquadIndexEntry[],
  club: string
): number[] {
  return dataset.filter((d) => d.club === club).map((d) => d.season);
}

export function canRerollClub(
  dataset: SquadIndexEntry[],
  current: DrawPair | null
): boolean {
  if (!current) return false;
  return clubsForSeason(dataset, current.season).length > 1;
}

export function canRerollSeason(
  dataset: SquadIndexEntry[],
  current: DrawPair | null
): boolean {
  if (!current) return false;
  return seasonsForClub(dataset, current.club).length > 1;
}

function rollPair(
  rng: () => number,
  dataset: SquadIndexEntry[],
  exclude: Set<string>
): DrawPair {
  const pool = dataset.filter((d) => !exclude.has(pairKey(d)));
  const candidates = pool.length ? pool : dataset;
  const entry = pick(rng, candidates);
  return { club: entry.club, season: entry.season };
}

function rerollPair(
  rng: () => number,
  dataset: SquadIndexEntry[],
  current: DrawPair,
  axis: "club" | "season",
  exclude: Set<string>
): DrawPair {
  if (axis === "season") {
    const seasons = seasonsForClub(dataset, current.club).filter(
      (s) => s !== current.season
    );
    if (seasons.length === 0) return current;
    const available = seasons.filter(
      (s) => !exclude.has(`${current.club}:${s}`)
    );
    const season = pick(rng, available.length ? available : seasons);
    return { club: current.club, season };
  }

  const clubs = clubsForSeason(dataset, current.season).filter(
    (c) => c !== current.club
  );
  if (clubs.length === 0) return current;
  const available = clubs.filter(
    (c) => !exclude.has(`${c}:${current.season}`)
  );
  const club = pick(rng, available.length ? available : clubs);
  return { club, season: current.season };
}

export function createGame(seed: string, opts: GameOptions): GameState {
  const slots = FORMATIONS[opts.formation];
  return {
    seed,
    rollIndex: 0,
    rerollNo: 0,
    draft: {
      formation: opts.formation,
      mode: opts.mode,
      slots,
      filled: slots.map(() => null),
      usedPlayerIds: [],
      rerollsLeft: MODE_CONFIG[opts.mode].rerolls,
    },
    current: null,
    recent: [],
  };
}

function pushRecent(recent: DrawPair[], pair: DrawPair): DrawPair[] {
  return [...recent, pair].slice(-6);
}

function choosePlayer(
  draft: GameState["draft"],
  player: SquadPlayer,
  slot: number
): GameState["draft"] {
  if (draft.usedPlayerIds.includes(player.playerId)) {
    throw new Error(`Player already used: ${player.name}`);
  }
  const slotDef = draft.slots[slot];
  if (!slotDef || draft.filled[slot]) {
    throw new Error(`Invalid or occupied slot ${slot}`);
  }
  if (!canPlayerPlayPosition(player, slotDef.pos)) {
    throw new Error(`${player.name} cannot play ${slotDef.pos}`);
  }
  const filled = draft.filled.slice();
  filled[slot] = player;
  return {
    ...draft,
    filled,
    usedPlayerIds: [...draft.usedPlayerIds, player.playerId],
  };
}

function movePlayer(
  draft: GameState["draft"],
  from: number,
  to: number
): GameState["draft"] {
  const player = draft.filled[from];
  if (!player) throw new Error(`No player at slot ${from}`);
  const movable = getMovableSlots(draft.slots, draft.filled, from);
  if (!movable.includes(to)) throw new Error(`Invalid move ${from}→${to}`);

  const filled = draft.filled.slice();
  const swap = filled[to];
  filled[to] = player;
  filled[from] = swap;
  return { ...draft, filled };
}

export function gameReducer(
  state: GameState,
  action: GameAction
): GameState {
  switch (action.type) {
    case "roll": {
      const rng = makeRng(`${state.seed}:roll:${state.rollIndex}`);
      const exclude = new Set(state.recent.map(pairKey));
      const pair = rollPair(rng, action.dataset, exclude);
      return {
        ...state,
        current: pair,
        rollIndex: state.rollIndex + 1,
        rerollNo: 0,
        recent: pushRecent(state.recent, pair),
      };
    }
    case "reroll": {
      if (!state.current) throw new Error("Roll first");
      if (state.draft.rerollsLeft <= 0) throw new Error("No rerolls left");
      const rng = makeRng(
        `${state.seed}:roll:${state.rollIndex}:rr:${state.rerollNo}:${action.axis}`
      );
      const exclude = new Set(state.recent.map(pairKey));
      const pair = rerollPair(
        rng,
        action.dataset,
        state.current,
        action.axis,
        exclude
      );
      return {
        ...state,
        current: pair,
        rerollNo: state.rerollNo + 1,
        draft: {
          ...state.draft,
          rerollsLeft: state.draft.rerollsLeft - 1,
        },
        recent: pushRecent(state.recent, pair),
      };
    }
    case "choose": {
      if (!state.current) {
        throw new Error("Roll before picking a player");
      }
      return {
        ...state,
        draft: choosePlayer(state.draft, action.player, action.slot),
        current: null,
      };
    }
    case "move":
      return {
        ...state,
        draft: movePlayer(state.draft, action.from, action.to),
      };
    case "restart":
      return createGame(action.seed, action.opts);
    default:
      return state;
  }
}

export function lineupComplete(state: GameState): boolean {
  return state.draft.filled.every((p) => p !== null);
}

export function openSlotIndex(state: GameState): number {
  return state.draft.filled.findIndex((p) => p === null);
}
