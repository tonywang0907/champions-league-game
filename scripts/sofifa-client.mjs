import fs from "fs";
import path from "path";
import fifaTeams from "./data/fifa-teams.json" with { type: "json" };
import { bestNameMatch, parseRatingValue } from "./rating-match.mjs";

const CACHE_PATH = "scripts/data/sofifa-squad-cache.json";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const cache = fs.existsSync(CACHE_PATH)
  ? JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"))
  : {};

function saveCache() {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** UCL end-year → SoFIFA roster id (spring update of matching FIFA/FC title). */
export function seasonToSofifaRoster(season) {
  if (season < 2007) return null;
  const fifaVer = season - 1999;
  if (fifaVer < 8 || fifaVer > 26) return null;
  return `${fifaVer}0023`;
}

function parseSquadFromHtml(html) {
  const players = [];

  const rowRe =
    /<tr[^>]*data-id="(\d+)"[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>[\s\S]*?<span[^>]*class="[^"]*pos[^"]*"[^>]*>[\s\S]*?<\/span>[\s\S]*?<td[^>]*class="[^"]*col-oa"[^>]*>\s*<em[^>]*>(\d+)<\/em>/gi;

  let m;
  while ((m = rowRe.exec(html))) {
    players.push({
      id: m[1],
      name: m[2].replace(/\s+/g, " ").trim(),
      overall: Number(m[3]),
    });
  }

  if (players.length) return players;

  const fallbackRe =
    /href="\/player\/(\d+)[^"]*"[^>]*>([^<]+)<\/a>[\s\S]{0,400}?<em>(\d{2})<\/em>/gi;
  while ((m = fallbackRe.exec(html))) {
    players.push({
      id: m[1],
      name: m[2].replace(/\s+/g, " ").trim(),
      overall: Number(m[3]),
    });
  }

  return players;
}

async function fetchSofifaJson(teamId, rosterId) {
  const url = `https://api.sofifa.net/team/${teamId}/${rosterId}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      Referer: "https://sofifa.com/",
    },
  });
  if (!res.ok) throw new Error(`SoFIFA API HTTP ${res.status}`);
  const data = await res.json();
  const squad = data?.players ?? data?.data?.players ?? [];
  return squad.map((p) => ({
    id: String(p.id ?? p.playerId),
    name: p.name ?? p.shortName,
    overall: Number(p.overallRating ?? p.overall ?? p.rating),
  }));
}

async function fetchSofifaHtml(teamId, fifaVer) {
  const url = `https://sofifa.com/team/${teamId}/${fifaVer}/`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html",
      Referer: "https://sofifa.com/",
    },
  });
  if (!res.ok) throw new Error(`SoFIFA HTML HTTP ${res.status}`);
  return parseSquadFromHtml(await res.text());
}

export async function fetchSofifaSquad(club, season) {
  const teamId = fifaTeams[club];
  const rosterId = seasonToSofifaRoster(season);
  if (!teamId || !rosterId) return [];

  const cacheKey = `${club}:${season}`;
  if (cache[cacheKey]) return cache[cacheKey];

  let squad = [];
  try {
    squad = await fetchSofifaJson(teamId, rosterId);
  } catch {
    const fifaVer = season - 1999;
    try {
      squad = await fetchSofifaHtml(teamId, fifaVer);
    } catch (err) {
      console.warn(`  sofifa unavailable for ${club} ${season}: ${err.message}`);
      return [];
    }
  }

  cache[cacheKey] = squad;
  saveCache();
  return squad;
}

export async function resolveSofifaRatingsForSquad(entry, squad) {
  const sofifaSquad = await fetchSofifaSquad(entry.club, entry.season);
  if (!sofifaSquad.length) return new Map();

  const ratings = new Map();
  for (const player of squad) {
    const match = bestNameMatch(player.name, sofifaSquad, 0.55);
    const ovr = parseRatingValue(match?.item?.overall);
    if (ovr != null) ratings.set(player.playerId, ovr);
  }
  return ratings;
}

export async function warmupSofifa() {
  await sleep(100);
}
