/**
 * Re-fetch squads missing marketValue, then rebuild position/season ratings.
 * Usage: node scripts/backfill-market-value.mjs [--limit N]
 */
import fs from "fs";
import path from "path";
import tmClubs from "./data/tm-clubs.json" with { type: "json" };
import {
  fetchHtml,
  parseSquadHtml,
  rebuildAllSquadForces,
  tmSaisonId,
  toSquadFile,
} from "./tm-utils.mjs";

const OUT_DIR = "public/squads";
const DELAY_MS = 1300;
const args = process.argv.slice(2);
const LIMIT = args.includes("--limit")
  ? Number(args[args.indexOf("--limit") + 1])
  : Infinity;

const tmMap = { ...tmClubs };

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function squadUrl(tm, saisonId) {
  return `https://www.transfermarkt.com/${tm.slug}/kader/verein/${tm.id}/saison_id/${saisonId}/plus/1`;
}

async function fetchSquad(tm, season) {
  await sleep(DELAY_MS);
  const html = await fetchHtml(squadUrl(tm, tmSaisonId(season)));
  if (!html.includes("Detailed squad")) return null;
  const players = parseSquadHtml(html);
  return players.length >= 6 ? players : null;
}

async function main() {
  const index = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, "index.json"), "utf8")
  );

  const targets = index.filter(
    (e) =>
      fs.existsSync(path.join(OUT_DIR, `${e.slug}.json`)) &&
      JSON.parse(fs.readFileSync(path.join(OUT_DIR, `${e.slug}.json`), "utf8"))
        .squad?.every((p) => !p.marketValue)
  );

  console.log(`Backfilling market value for ${targets.length} squads…`);

  let done = 0;
  for (const entry of targets) {
    if (done >= LIMIT) break;
    const tm = tmMap[entry.club];
    if (!tm) continue;

    try {
      const tmPlayers = await fetchSquad(tm, entry.season);
      if (!tmPlayers) continue;
      const file = path.join(OUT_DIR, `${entry.slug}.json`);
      fs.writeFileSync(
        file,
        JSON.stringify(toSquadFile(entry, tmPlayers), null, 2) + "\n"
      );
      done++;
      if (done % 25 === 0) console.log(`  ${done}… (${entry.slug})`);
    } catch (e) {
      console.warn("fail", entry.slug, e.message);
    }
  }

  const { updated, cohorts } = rebuildAllSquadForces(OUT_DIR, index);
  console.log(`Backfilled ${done} squads. Rebuilt ${updated} ratings (${cohorts} cohorts).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
