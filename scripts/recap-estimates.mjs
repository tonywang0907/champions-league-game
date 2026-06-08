/**
 * Re-applies the (now-capped) market-value estimate to players that have NO
 * real rating source, fixing the overinflated forces (e.g. an 18-yr-old at 99).
 * Leaves every real-source player (fifa / fifa26 / fotmob / sofifa) untouched,
 * so it cannot damage imported or FIFA-rated squads. Run after editing the
 * estimate cap in rating-curves.mjs.
 */
import fs from "fs";
import { readdirSync } from "fs";
import { buildCohortCurves, marketValueToForce, positionCategory } from "./rating-curves.mjs";

const DIR = "public/squads";
const REAL_SOURCES = new Set(["fifa", "fifa26", "fotmob", "sofifa"]);
const isReal = (p) => REAL_SOURCES.has(p.ratingSource) || p.rawRating != null;

const files = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "index.json");
const squads = [];
for (const f of files) {
  try {
    const data = JSON.parse(fs.readFileSync(`${DIR}/${f}`, "utf8"));
    squads.push({ f, data });
  } catch {
    /* skip */
  }
}

// Cohort curves are built from ALL players (real + estimated) so the percentile
// reference matches how the original estimate was produced.
const records = [];
for (const { data } of squads) {
  for (const p of data.squad ?? []) {
    records.push({ season: data.season, category: p.category ?? positionCategory(p.positions?.[0]), marketValue: p.marketValue, force: p.force });
  }
}
const curves = buildCohortCurves(records);

let changed = 0;
let filesChanged = 0;
for (const { f, data } of squads) {
  let dirty = false;
  for (const p of data.squad ?? []) {
    if (isReal(p)) continue; // never touch real ratings
    const category = positionCategory(p.positions?.[0] ?? "MEI");
    const force = marketValueToForce(p.marketValue, data.season, category, curves);
    if (p.force !== force || p.legend !== false) {
      p.force = force;
      p.legend = false; // estimates are never legends
      changed++;
      dirty = true;
    }
  }
  if (dirty) {
    fs.writeFileSync(`${DIR}/${f}`, JSON.stringify(data, null, 2) + "\n");
    filesChanged++;
  }
}
console.log(`Recapped ${changed} estimated players across ${filesChanged} files.`);
