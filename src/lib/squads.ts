import { CHAMPIONS_LEAGUE_END, CHAMPIONS_LEAGUE_START } from "./constants";
import type { EraMode, SquadFile, SquadIndexEntry, SquadPlayer } from "./types";

export function filterIndexByEra(
  index: SquadIndexEntry[],
  era: EraMode
): SquadIndexEntry[] {
  // Hide teams whose squad is fully unrated (flagged rated === false).
  const rated = index.filter((e) => e.rated !== false);
  if (era === "ucl") {
    return rated.filter(
      (e) =>
        e.season >= CHAMPIONS_LEAGUE_START && e.season <= CHAMPIONS_LEAGUE_END
    );
  }
  return rated.filter((e) => e.season < CHAMPIONS_LEAGUE_START);
}

const cache = new Map<string, SquadPlayer[]>();

export async function loadSquadIndex(): Promise<SquadIndexEntry[]> {
  const res = await fetch("/squads/index.json");
  if (!res.ok) throw new Error("Failed to load squad index");
  return res.json();
}

export async function loadSquad(slug: string): Promise<SquadPlayer[]> {
  const cached = cache.get(slug);
  if (cached) return cached;

  const res = await fetch(`/squads/${slug}.json`);
  if (!res.ok) throw new Error(`Failed to load squad ${slug}`);
  const data: SquadFile = await res.json();
  cache.set(slug, data.squad);
  return data.squad;
}

export function getSlug(
  index: SquadIndexEntry[],
  club: string,
  season: number
): string | undefined {
  return index.find((e) => e.club === club && e.season === season)?.slug;
}

export async function ensureSquad(
  index: SquadIndexEntry[],
  club: string,
  season: number
): Promise<SquadPlayer[]> {
  const slug = getSlug(index, club, season);
  if (!slug) throw new Error(`No squad for ${club} ${season}`);
  return topStarters(await loadSquad(slug));
}

/**
 * Trim a full roster down to the matchday "starters": the best players per
 * position category, by rating. Keeps enough depth to fill any formation
 * (max needs are GK 1, DEF 4, MID 5, ATT 3) plus a small bench, so every team
 * stays draftable while the deep reserves / academy fringe are hidden.
 */
const STARTER_CAPS: Record<string, number> = {
  GOL: 2,
  DEF: 6,
  MID: 7,
  ATT: 5,
};

export function topStarters(squad: SquadPlayer[]): SquadPlayer[] {
  const byCat = new Map<string, SquadPlayer[]>();
  for (const p of squad) {
    const cat = p.category ?? "MID";
    const arr = byCat.get(cat);
    if (arr) arr.push(p);
    else byCat.set(cat, [p]);
  }
  const kept: SquadPlayer[] = [];
  for (const [cat, players] of byCat) {
    const cap = STARTER_CAPS[cat] ?? 5;
    players.sort((a, b) => b.force - a.force);
    kept.push(...players.slice(0, cap));
  }
  return kept;
}

export function sortSquadPlayers(squad: SquadPlayer[]): SquadPlayer[] {
  return [...squad].sort((a, b) => b.force - a.force);
}
