import fs from "fs";
import path from "path";
import fotmobTeams from "./data/fotmob-teams.json" with { type: "json" };
import fotmobLeagues from "./data/fotmob-leagues.json" with { type: "json" };
import { createFotmobHeader } from "./fotmob-auth.mjs";
import { bestNameMatch, parseRatingValue } from "./rating-match.mjs";

const SEASON_CACHE_PATH = "scripts/data/fotmob-season-cache.json";
const LEAGUE_LINKS_CACHE_PATH = "scripts/data/fotmob-league-links-cache.json";
const RATING_CACHE_PATH = "scripts/data/fotmob-rating-cache.json";

const seasonCache = fs.existsSync(SEASON_CACHE_PATH)
  ? JSON.parse(fs.readFileSync(SEASON_CACHE_PATH, "utf8"))
  : {};
const leagueLinksCache = fs.existsSync(LEAGUE_LINKS_CACHE_PATH)
  ? JSON.parse(fs.readFileSync(LEAGUE_LINKS_CACHE_PATH, "utf8"))
  : {};
const ratingCache = fs.existsSync(RATING_CACHE_PATH)
  ? JSON.parse(fs.readFileSync(RATING_CACHE_PATH, "utf8"))
  : {};

function saveSeasonCache() {
  fs.mkdirSync(path.dirname(SEASON_CACHE_PATH), { recursive: true });
  fs.writeFileSync(SEASON_CACHE_PATH, JSON.stringify(seasonCache, null, 2));
}

function saveRatingCache() {
  fs.mkdirSync(path.dirname(RATING_CACHE_PATH), { recursive: true });
  fs.writeFileSync(RATING_CACHE_PATH, JSON.stringify(ratingCache, null, 2));
}

function seasonLabel(season) {
  return `${season - 1}/${season}`;
}

function saveLeagueLinksCache() {
  fs.mkdirSync(path.dirname(LEAGUE_LINKS_CACHE_PATH), { recursive: true });
  fs.writeFileSync(
    LEAGUE_LINKS_CACHE_PATH,
    JSON.stringify(leagueLinksCache, null, 2)
  );
}

async function leagueSeasonLinks(leagueId) {
  if (leagueLinksCache[leagueId]) return leagueLinksCache[leagueId];

  const apiPath = `/api/data/leagues?id=${leagueId}&tab=stats&season=2024/2025`;
  const token = createFotmobHeader(apiPath);
  const res = await fetch(`https://www.fotmob.com${apiPath}`, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "x-mas": token,
    },
  });
  if (!res.ok) {
    throw new Error(`FotMob league links HTTP ${res.status}`);
  }

  const data = await res.json();
  const map = {};
  for (const link of data?.stats?.seasonStatLinks ?? []) {
    if (link?.Name && link?.TournamentId) {
      map[link.Name] = link.TournamentId;
    }
  }

  leagueLinksCache[leagueId] = map;
  saveLeagueLinksCache();
  return map;
}

async function fotmobLeagueMeta(leagueId, season) {
  const key = `${leagueId}:${season}`;
  if (seasonCache[key]) return seasonCache[key];

  const label = seasonLabel(season);
  const links = await leagueSeasonLinks(leagueId);
  const tournamentId = links[label];
  if (!tournamentId) {
    throw new Error(`No FotMob tournament for ${label} in league ${leagueId}`);
  }

  seasonCache[key] = { tournamentId, label };
  saveSeasonCache();
  return seasonCache[key];
}

async function fetchLeagueSeasonRatings(leagueId, tournamentId) {
  const key = `${leagueId}:${tournamentId}`;
  if (ratingCache[key]) return ratingCache[key];

  const url = `https://data.fotmob.com/stats/${leagueId}/season/${tournamentId}/rating.json`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) {
    throw new Error(`FotMob rating CDN HTTP ${res.status}`);
  }

  const data = await res.json();
  const list = data?.TopLists?.[0]?.StatList ?? [];
  const parsed = list.map((p) => ({
    id: String(p.ParticiantId ?? p.ParticipantId ?? p.id),
    name: p.ParticipantName ?? p.name,
    teamId: p.TeamId ?? p.teamId,
    rating: parseRatingValue(p.StatValue ?? p.value),
    minutes: p.MinutesPlayed ?? 0,
  }));

  ratingCache[key] = parsed;
  saveRatingCache();
  return parsed;
}

const clubLeagueCache = {};

async function resolveLeagueId(club, teamId) {
  if (clubLeagueCache[club]) return clubLeagueCache[club];
  if (fotmobLeagues[club]) {
    clubLeagueCache[club] = fotmobLeagues[club];
    return clubLeagueCache[club];
  }
  const apiPath = `/api/data/teams?id=${teamId}&tab=overview&type=team`;
  const token = createFotmobHeader(apiPath);
  const res = await fetch(`https://www.fotmob.com${apiPath}`, {
    headers: { "User-Agent": "Mozilla/5.0", "x-mas": token },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const leagueId = data?.details?.primaryLeagueId ?? null;
  if (leagueId) clubLeagueCache[club] = leagueId;
  return leagueId;
}

export async function resolveFotmobRatingsForSquad(entry, squad) {
  const teamId = fotmobTeams[entry.club];
  if (!teamId) return new Map();
  const leagueId = await resolveLeagueId(entry.club, teamId);
  if (!leagueId) return new Map();

  let meta;
  try {
    meta = await fotmobLeagueMeta(leagueId, entry.season);
  } catch (err) {
    console.warn(`  fotmob meta ${entry.slug}: ${err.message}`);
    return new Map();
  }

  let pool;
  try {
    pool = await fetchLeagueSeasonRatings(leagueId, meta.tournamentId);
  } catch (err) {
    console.warn(`  fotmob ratings ${entry.slug}: ${err.message}`);
    return new Map();
  }

  const teamPool = pool.filter((p) => p.teamId === teamId && p.rating != null);
  const ratings = new Map();

  for (const player of squad) {
    const match = bestNameMatch(player.name, teamPool, 0.55);
    if (match?.item?.rating != null) {
      ratings.set(player.playerId, match.item.rating);
    }
  }

  return ratings;
}
