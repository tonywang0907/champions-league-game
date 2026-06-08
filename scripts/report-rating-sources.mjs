/**
 * Audit each player's rating source (FIFA / FotMob / TM fallback) and write the
 * FIFA- and FotMob-sourced players out so the overalls can be spot-checked.
 *
 *   node scripts/report-rating-sources.mjs            # full report
 *   node scripts/report-rating-sources.mjs --club ARS # one club
 */
import fs from "fs";
import path from "path";

const SQUAD_DIR = "public/squads";
const OUT_JSON = "scripts/data/rating-source-report.json";
const OUT_CSV = "scripts/data/rating-source-report.csv";

const args = process.argv.slice(2);
const CLUB_FILTER = args.includes("--club")
  ? args[args.indexOf("--club") + 1]
  : null;

function loadSquads() {
  const out = [];
  for (const file of fs.readdirSync(SQUAD_DIR)) {
    if (!file.endsWith(".json") || file === "index.json") continue;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(SQUAD_DIR, file), "utf8"));
      if (data?.squad?.length) out.push(data);
    } catch {
      // skip unreadable
    }
  }
  return out;
}

function main() {
  const squads = loadSquads().filter(
    (s) => !CLUB_FILTER || s.club === CLUB_FILTER
  );

  const sourced = []; // FIFA + FotMob players (the externally verifiable ones)
  const counts = {};
  let totalPlayers = 0;

  for (const squad of squads) {
    for (const p of squad.squad) {
      totalPlayers++;
      const src = p.ratingSource ?? "none";
      counts[src] = (counts[src] ?? 0) + 1;
      if (src === "fifa" || src === "fotmob") {
        sourced.push({
          club: squad.club,
          season: squad.season,
          name: p.name,
          source: src,
          force: p.force,
          rawRating: p.rawRating, // FIFA overall (e.g. 84) or FotMob avg (e.g. 7.64)
        });
      }
    }
  }

  sourced.sort(
    (a, b) =>
      a.club.localeCompare(b.club) ||
      a.season - b.season ||
      b.force - a.force
  );

  fs.writeFileSync(OUT_JSON, JSON.stringify(sourced, null, 2) + "\n");

  const csv = [
    "club,season,name,source,force,rawRating",
    ...sourced.map(
      (p) =>
        `${p.club},${p.season},"${p.name.replace(/"/g, '""')}",${p.source},${p.force},${p.rawRating}`
    ),
  ].join("\n");
  fs.writeFileSync(OUT_CSV, csv + "\n");

  console.log(`Players total: ${totalPlayers}`);
  console.log("By source:");
  for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    const pct = ((v / totalPlayers) * 100).toFixed(1);
    console.log(`  ${k.padEnd(14)} ${String(v).padStart(6)}  ${pct}%`);
  }
  console.log(`\nFIFA/FotMob-sourced players written to:`);
  console.log(`  ${OUT_JSON}`);
  console.log(`  ${OUT_CSV}`);
  console.log(
    `\nSpot-check: source='fifa' → rawRating is the FIFA game overall (e.g. 84);`
  );
  console.log(
    `source='fotmob' → rawRating is the FotMob season avg (e.g. 7.64).`
  );
}

main();
