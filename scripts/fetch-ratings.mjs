/**
 * Resolve player overalls, FIFA-first — no Transfermarkt market value anywhere:
 *   1. FIFA game overall (offline dataset, seasons 2007–2026) — primary.
 *   2. FotMob season match-rating — fills players FIFA misses (2017+ stars).
 *   3. Otherwise "unrated" — tagged + parked at the floor (no Transfermarkt,
 *      no estimate), so the player is identifiable and the game still runs.
 * Then calibrate forces per squad so FIFA/FotMob land on one consistent scale.
 */
import fs from "fs";
import path from "path";
import { resolveFotmobRatingsForSquad } from "./fotmob-client.mjs";
import { resolveFifaRatingsForSquad } from "./fifa-dataset-client.mjs";
import {
  applyPlayerRating,
  calibrateSquadForces,
  FOTMOB_START,
  harmonizeEraBoundary,
  MIN_SEASON,
} from "./rating-normalize.mjs";
import { positionCategory } from "./rating-curves.mjs";

const OUT_DIR = "public/squads";
const MAX_YEAR = 2026;
const DELAY_MS = 150;

const args = process.argv.slice(2);
const LIMIT = args.includes("--limit")
  ? Number(args[args.indexOf("--limit") + 1])
  : Infinity;
const FORCE = args.includes("--force");
const SKIP_FETCH = args.includes("--skip-fetch");
const CLUB_FILTER = args.includes("--club")
  ? args[args.indexOf("--club") + 1]
  : null;
const SEASON_FILTER = args.includes("--season")
  ? Number(args[args.indexOf("--season") + 1])
  : null;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function loadSquadFiles(index) {
  const files = [];
  for (const entry of index) {
    const file = path.join(OUT_DIR, `${entry.slug}.json`);
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!data?.squad?.length) continue;
      files.push({ entry, data, file });
    } catch {
      // skip
    }
  }
  return files;
}

/**
 * Pull every source we can for this squad. FIFA is offline (cheap, no network);
 * FotMob is networked and only worth it for 2017+ where its CDN has data.
 */
async function fetchAllRatings(entry, squad, skipFetch) {
  const fifaById = resolveFifaRatingsForSquad(entry, squad);

  let fotmobById = new Map();
  if (!skipFetch && entry.season >= FOTMOB_START) {
    try {
      fotmobById = await resolveFotmobRatingsForSquad(entry, squad, DELAY_MS);
    } catch (err) {
      console.warn(`  fotmob fail ${entry.slug}: ${err.message}`);
    }
  }
  return { fifaById, fotmobById };
}

/**
 * Per player, pick the best available source: FIFA → FotMob → unrated.
 * Players neither FIFA nor FotMob covers are tagged "unrated" (floor force, no
 * Transfermarkt, no estimate) so they're identifiable and the game still runs.
 */
function applyRatingsToSquad(squad, entry, { fifaById, fotmobById }) {
  return squad.map((player) => {
    const fifa = fifaById.get(player.playerId);
    if (fifa != null) return applyPlayerRating(player, fifa, "fifa");

    const fotmob = fotmobById.get(player.playerId);
    if (fotmob != null) return applyPlayerRating(player, fotmob, "fotmob");

    return applyPlayerRating(player, null, "unrated");
  });
}

/** Every squad file on disk, not just index entries — orphans must get rated too. */
function discoverSquadEntries() {
  const index = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, "index.json"), "utf8")
  );
  const bySlug = new Map(index.map((e) => [e.slug, e]));

  const entries = [];
  for (const file of fs.readdirSync(OUT_DIR)) {
    if (!file.endsWith(".json") || file === "index.json") continue;
    const slug = file.replace(/\.json$/, "");

    let entry = bySlug.get(slug);
    if (!entry) {
      // Orphan file (not in index): recover metadata from the squad itself.
      try {
        const data = JSON.parse(
          fs.readFileSync(path.join(OUT_DIR, file), "utf8")
        );
        if (!data?.squad?.length) continue;
        const [club] = slug.split("-");
        entry = {
          club: data.club ?? club,
          season: data.season ?? Number(slug.split("-").pop()),
          slug,
          name: data.name ?? data.club ?? club,
        };
      } catch {
        continue;
      }
    }
    entries.push(entry);
  }
  return entries;
}

async function main() {
  let targets = discoverSquadEntries().filter(
    (e) => e.season >= MIN_SEASON && e.season <= MAX_YEAR
  );
  if (CLUB_FILTER) targets = targets.filter((e) => e.club === CLUB_FILTER);
  if (SEASON_FILTER) targets = targets.filter((e) => e.season === SEASON_FILTER);

  const squadFiles = loadSquadFiles(targets);

  console.log(
    `Rating ${squadFiles.length} squads (${MIN_SEASON}–${MAX_YEAR})…`
  );
  console.log(
    `Source priority: FIFA (2007–2026) → FotMob (2017+) → unrated. No Transfermarkt, no estimate.`
  );

  let processed = 0;
  let fetched = 0;
  const updatedSquads = new Map();

  for (const { entry, data, file } of squadFiles) {
    if (processed >= LIMIT) break;

    if (SKIP_FETCH) {
      const rated = data.squad.map((p) =>
        p.rawRating != null && p.ratingSource && p.ratingSource !== "unrated"
          ? applyPlayerRating(p, p.rawRating, p.ratingSource)
          : applyPlayerRating(p, null, "unrated")
      );
      data.squad = calibrateSquadForces(rated, entry.club);
      fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
      updatedSquads.set(entry.slug, data.squad);
      processed++;
      continue;
    }

    const ratings = await fetchAllRatings(entry, data.squad, SKIP_FETCH);
    if (ratings.fifaById.size || ratings.fotmobById.size) fetched++;
    if (entry.season >= FOTMOB_START) await sleep(DELAY_MS);

    const rated = applyRatingsToSquad(data.squad, entry, ratings);
    data.squad = calibrateSquadForces(rated, entry.club);

    for (const p of data.squad) {
      p.category = positionCategory(p.positions?.[0] ?? "MEI");
    }

    fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
    updatedSquads.set(entry.slug, data.squad);
    processed++;

    if (processed % 10 === 0) {
      console.log(`  processed ${processed}/${squadFiles.length}…`);
    }
  }

  harmonizeEraBoundary(updatedSquads);

  for (const [slug, squad] of updatedSquads) {
    const file = path.join(OUT_DIR, `${slug}.json`);
    if (!fs.existsSync(file)) continue;
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    data.squad = squad;
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  }

  const bySource = {};
  for (const squad of updatedSquads.values()) {
    for (const p of squad) {
      const src = p.ratingSource ?? "unknown";
      bySource[src] = (bySource[src] ?? 0) + 1;
    }
  }

  console.log(`\nDone: ${processed} squads processed, ${fetched} fetched.`);
  console.log("Players by source:", bySource);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
