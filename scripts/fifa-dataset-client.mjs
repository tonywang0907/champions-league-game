/**
 * Resolve FIFA-game overall ratings for a squad from the offline per-season
 * index (scripts/data/fifa-by-season.json, built by build-fifa-index.mjs).
 *
 * Strategy per squad:
 *   1. Look up that season's full FIFA player pool.
 *   2. Find the FIFA club whose name best matches our club, building a
 *      club-scoped candidate pool (avoids same-name cross-club collisions).
 *   3. Fuzzy-match each of our players against the club pool first, then fall
 *      back to the whole-season pool for players the club pool misses
 *      (loans, late transfers, name drift).
 *
 * Returns Map<playerId, overall> where overall is the 0–99 FIFA rating.
 */
import fs from "fs";
import { CLUBS } from "./team-map.mjs";
import { bestNameMatch, nameSimilarity, normalizeName } from "./rating-match.mjs";

const INDEX_PATH = "scripts/data/fifa-by-season.json";

let INDEX = null;
function loadIndex() {
  if (INDEX) return INDEX;
  INDEX = fs.existsSync(INDEX_PATH)
    ? JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"))
    : {};
  return INDEX;
}

/**
 * Our short club names → the form FIFA datasets use. Mostly for abbreviations
 * that would otherwise mis-match on a shared generic token ("United", "City").
 */
const FIFA_CLUB_ALIASES = {
  MCI: "Manchester City",
  MUN: "Manchester United",
  PSG: "Paris Saint-Germain",
  TOT: "Tottenham Hotspur",
  WOB: "VfL Wolfsburg",
  S04: "FC Schalke 04",
  BAY: "FC Bayern München",
  BVB: "Borussia Dortmund",
  RBL: "RB Leipzig",
  ATM: "Atlético de Madrid",
  RMA: "Real Madrid",
  BAR: "FC Barcelona",
  AZA: "AZ Alkmaar",
  SCP: "Sporting CP",
  INT: "Inter",
};

/** FIFA dataset has full club names; prefer an explicit alias, else CLUBS name. */
function clubDisplayName(club) {
  return FIFA_CLUB_ALIASES[club] ?? CLUBS[club]?.name ?? club;
}

/** Cache club→season pool resolution so repeated squads of one club are cheap. */
const clubPoolCache = new Map();

function resolveClubPool(seasonPool, club, season) {
  const cacheKey = `${club}:${season}`;
  if (clubPoolCache.has(cacheKey)) return clubPoolCache.get(cacheKey);

  const want = normalizeName(clubDisplayName(club));
  // Drop generic tokens that alone shouldn't anchor a club match.
  const GENERIC = new Set(["fc", "cf", "city", "united", "real", "club", "afc", "de", "ac"]);
  const wantTokens = new Set(
    want.split(" ").filter((t) => t.length > 1)
  );
  const wantDistinctive = new Set(
    [...wantTokens].filter((t) => !GENERIC.has(t))
  );

  // Score each FIFA club: reward overlap as a fraction of BOTH names' tokens,
  // so "Sheffield United" can't beat "Manchester United" on the shared word.
  const clubScores = new Map();
  for (const p of seasonPool) {
    if (!p.club) continue;
    if (clubScores.has(p.club)) continue;
    const fifaTokens = normalizeName(p.club)
      .split(" ")
      .filter((t) => t.length > 1);
    const fifaSet = new Set(fifaTokens);

    let inter = 0;
    let distinctiveHit = 0;
    for (const t of wantTokens) {
      if (fifaSet.has(t)) {
        inter++;
        if (wantDistinctive.has(t)) distinctiveHit++;
      }
    }
    // Dice-ish overlap, then require at least one distinctive (non-generic) hit.
    const overlap = (2 * inter) / (wantTokens.size + fifaSet.size);
    const score = distinctiveHit > 0 ? overlap : overlap * 0.2;
    clubScores.set(p.club, score);
  }

  let bestClub = null;
  let bestScore = 0;
  for (const [name, score] of clubScores) {
    if (score > bestScore) {
      bestScore = score;
      bestClub = name;
    }
  }

  // Require a reasonably confident match; otherwise no reliable club scope.
  const pool =
    bestClub && bestScore >= 0.45
      ? seasonPool.filter((p) => p.club === bestClub)
      : [];

  const result = { bestClub, bestScore, pool };
  clubPoolCache.set(cacheKey, result);
  return result;
}

/**
 * Whole-season match for players the club pool missed (mid-season transfers,
 * B-team/youth listed under a separate FIFA club). Same-surname collisions are
 * the risk, so accept a slightly lower name score only when the top candidate is
 * unambiguous — it clearly beats the runner-up, or its FIFA club name shares a
 * token with ours (e.g. "FC Barcelona B" ↔ "FC Barcelona").
 */
function wideMatch(name, seasonPool, ourClubTokens) {
  const scored = seasonPool
    .map((p) => ({ item: p, score: nameSimilarity(name, p.name) }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best) return null;

  // Strong name match → trust outright.
  if (best.score >= 0.82) return best;

  // Moderate match (0.72–0.82): require it to be unambiguous.
  if (best.score >= 0.72) {
    const runnerUp = scored[1]?.score ?? 0;
    const clear = best.score - runnerUp >= 0.1;
    const clubTokens = normalizeName(best.item.club || "")
      .split(" ")
      .filter(Boolean);
    const clubAgrees = clubTokens.some((t) => ourClubTokens.has(t));
    if (clear || clubAgrees) return best;
  }

  return null;
}

export function resolveFifaRatingsForSquad(entry, squad) {
  const index = loadIndex();
  const seasonPool = index[String(entry.season)];
  if (!seasonPool?.length) return new Map();

  const { pool: clubPool } = resolveClubPool(seasonPool, entry.club, entry.season);
  const ourClubTokens = new Set(
    normalizeName(clubDisplayName(entry.club))
      .split(" ")
      .filter((t) => t.length > 1)
  );

  const ratings = new Map();
  for (const player of squad) {
    // Club-scoped match first (high confidence, low collision risk).
    let match = clubPool.length
      ? bestNameMatch(player.name, clubPool, 0.6)
      : null;

    // Then search the whole season for transfers / B-team / youth.
    if (!match) match = wideMatch(player.name, seasonPool, ourClubTokens);

    const ovr = match?.item?.overall;
    if (Number.isFinite(ovr)) ratings.set(player.playerId, ovr);
  }

  return ratings;
}

/** Diagnostics: how well did a club resolve for a season. */
export function describeClubResolution(entry) {
  const index = loadIndex();
  const seasonPool = index[String(entry.season)];
  if (!seasonPool?.length) return { season: entry.season, available: false };
  const { bestClub, bestScore, pool } = resolveClubPool(
    seasonPool,
    entry.club,
    entry.season
  );
  return {
    season: entry.season,
    available: true,
    ourName: clubDisplayName(entry.club),
    fifaClub: bestClub,
    score: Number(bestScore.toFixed(2)),
    clubPoolSize: pool.length,
  };
}
