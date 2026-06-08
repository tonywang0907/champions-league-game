/**
 * Fetch real squad rosters from Transfermarkt for seasons 1992–2026.
 */
import fs from "fs";
import path from "path";
import tmClubs from "./data/tm-clubs.json" with { type: "json" };
import {
  fetchHtml,
  isGenericSquadFile,
  parseSquadHtml,
  rebuildAllSquadForces,
  tmSaisonId,
  toSquadFile,
} from "./tm-utils.mjs";

const OUT_DIR = "public/squads";
const CACHE_PATH = "scripts/data/tm-club-cache.json";
const TM_PATH = "scripts/data/tm-clubs.json";
const MIN_YEAR = 1993;
const MAX_YEAR = 2026;
const DELAY_MS = 1300;

const args = process.argv.slice(2);
const LIMIT = args.includes("--limit")
  ? Number(args[args.indexOf("--limit") + 1])
  : Infinity;
const FORCE = args.includes("--force");
const MAPPED_ONLY = args.includes("--mapped-only");
const CLUB_FILTER = args.includes("--club")
  ? args[args.indexOf("--club") + 1]
  : null;
const SEASON_FILTER = args.includes("--season")
  ? Number(args[args.indexOf("--season") + 1])
  : null;

let tmMap = { ...tmClubs };
const cache = fs.existsSync(CACHE_PATH)
  ? JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"))
  : {};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function squadUrl(tm, saisonId) {
  return `https://www.transfermarkt.com/${tm.slug}/kader/verein/${tm.id}/saison_id/${saisonId}/plus/1`;
}

function isValidSquadPage(html) {
  return html.includes("Detailed squad") && parseSquadHtml(html).length >= 6;
}

async function searchClub(name) {
  const key = name.toLowerCase().trim();
  if (cache[key]) return cache[key];

  const url = `https://www.transfermarkt.com/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(name)}&Verein_sg=0`;
  await sleep(DELAY_MS);
  const html = await fetchHtml(url);
  const re = /href="\/([^/]+)\/startseite\/verein\/(\d+)"/gi;
  const hits = [];
  let m;
  while ((m = re.exec(html))) {
    if (!m[1].includes("-u1") && !m[1].includes("-jugend"))
      hits.push({ slug: m[1], id: Number(m[2]) });
  }
  if (!hits.length) return null;

  const hit = hits[0];
  cache[key] = hit;
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
  return hit;
}

async function fetchSquad(tm, season) {
  const saisonId = tmSaisonId(season);
  const url = squadUrl(tm, saisonId);
  await sleep(DELAY_MS);
  const html = await fetchHtml(url);
  if (!isValidSquadPage(html)) return null;
  return parseSquadHtml(html);
}

async function resolveAndFetch(entry) {
  const candidates = [];
  if (tmMap[entry.club]) candidates.push(tmMap[entry.club]);
  const cached = cache[entry.name.toLowerCase()];
  if (cached) candidates.push(cached);
  if (!MAPPED_ONLY) {
    const searched = await searchClub(entry.name);
    if (searched) candidates.push(searched);
  }

  const tried = new Set();
  for (const tm of candidates) {
    const key = `${tm.slug}:${tm.id}`;
    if (tried.has(key)) continue;
    tried.add(key);

    const players = await fetchSquad(tm, entry.season);
    if (players && players.length >= 6) {
      tmMap[entry.club] = tm;
      return players;
    }
  }
  return null;
}

function saveTmMap() {
  fs.writeFileSync(TM_PATH, JSON.stringify(tmMap, null, 2));
}

async function main() {
  const index = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, "index.json"), "utf8")
  );

  let targets = index.filter(
    (e) => e.season >= MIN_YEAR && e.season <= MAX_YEAR
  );
  if (CLUB_FILTER) targets = targets.filter((e) => e.club === CLUB_FILTER);
  if (SEASON_FILTER) targets = targets.filter((e) => e.season === SEASON_FILTER);

  targets.sort((a, b) => {
    const am = tmMap[a.club] ? 0 : 1;
    const bm = tmMap[b.club] ? 0 : 1;
    return am - bm || a.season - b.season;
  });

  console.log(
    `Fetching squads for ${targets.length} entries (${MIN_YEAR}–${MAX_YEAR})…`
  );

  let fetched = 0;
  let skipped = 0;
  let failed = 0;

  for (const entry of targets) {
    if (fetched >= LIMIT) break;

    const file = path.join(OUT_DIR, `${entry.slug}.json`);
    if (fs.existsSync(file) && !FORCE) {
      try {
        const existing = JSON.parse(fs.readFileSync(file, "utf8"));
        const needsMarketValue =
          !isGenericSquadFile(existing) &&
          existing.squad?.length > 0 &&
          existing.squad.every((p) => !p.marketValue);
        if (!isGenericSquadFile(existing) && !needsMarketValue) {
          skipped++;
          continue;
        }
      } catch {
        // corrupt/empty file — refetch
      }
    }

    try {
      const tmPlayers = await resolveAndFetch(entry);
      if (!tmPlayers) {
        failed++;
        continue;
      }

      fs.writeFileSync(
        file,
        JSON.stringify(toSquadFile(entry, tmPlayers), null, 2)
      );
      fetched++;
      if (fetched % 25 === 0) {
        console.log(`  fetched ${fetched}… (${entry.slug})`);
        saveTmMap();
      }
    } catch (e) {
      console.warn("  fail", entry.slug, e.message);
      failed++;
    }
  }

  saveTmMap();
  console.log(
    `\nDone: ${fetched} fetched, ${skipped} already real, ${failed} failed`
  );

  const fullIndex = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, "index.json"), "utf8")
  );
  const { updated, cohorts } = rebuildAllSquadForces(OUT_DIR, fullIndex);
  console.log(
    `MV fields refreshed: ${updated} players, ${cohorts} cohorts. Run npm run squads:ratings for FotMob/SoFIFA forces.`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
