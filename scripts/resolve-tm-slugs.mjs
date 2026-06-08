/**
 * Resolve + verify Transfermarkt slugs for clubs in index (1992–2026).
 * Updates scripts/data/tm-clubs.json and scripts/data/tm-club-cache.json
 */
import fs from "fs";
import path from "path";
import tmClubs from "./data/tm-clubs.json" with { type: "json" };
import { fetchHtml, parseSquadHtml, tmSaisonId } from "./tm-utils.mjs";

const CACHE_PATH = "scripts/data/tm-club-cache.json";
const TM_CLUBS_PATH = "scripts/data/tm-clubs.json";
const DELAY = 1400;
const cache = fs.existsSync(CACHE_PATH)
  ? JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"))
  : {};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isJunkName(name) {
  return (
    name.length < 3 ||
    /^[QPWS]\s/.test(name) ||
    /\bQ\s*P\b|\bP\s*P\b|footballer/i.test(name) ||
    /^#/.test(name)
  );
}

async function searchClub(name) {
  const key = name.toLowerCase();
  if (cache[key]) return cache[key];

  const url = `https://www.transfermarkt.com/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(name)}&Verein_sg=0`;
  await sleep(DELAY);
  const html = await fetchHtml(url);
  const re = /href="\/([^/]+)\/startseite\/verein\/(\d+)"/gi;
  const hits = [];
  let m;
  while ((m = re.exec(html))) hits.push({ slug: m[1], id: Number(m[2]) });
  if (!hits.length) return null;

  const norm = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const best =
    hits.find((h) => h.slug.replace(/-/g, "").includes(norm.slice(0, 6))) ??
    hits[0];
  cache[key] = best;
  return best;
}

async function verify(tm, season = 2022) {
  const url = `https://www.transfermarkt.com/${tm.slug}/kader/verein/${tm.id}/saison_id/${tmSaisonId(season)}/plus/1`;
  await sleep(DELAY);
  const html = await fetchHtml(url);
  const n = parseSquadHtml(html).length;
  const ok = n >= 8 && !html.includes("Detailed squad");
  return { n, ok: n >= 8 && html.includes("Detailed squad") };
}

async function main() {
  const index = JSON.parse(fs.readFileSync("public/squads/index.json", "utf8"));
  const clubs = new Map();
  for (const e of index.filter((x) => x.season >= 1992 && x.season <= 2026)) {
    if (isJunkName(e.name)) continue;
    if (!clubs.has(e.club)) clubs.set(e.club, e.name);
  }

  const updated = { ...tmClubs };
  let fixed = 0;
  let added = 0;

  // Fix known bad slugs
  const knownFixes = {
    INT: { id: 75, slug: "inter-milan" },
    MIL: { id: 46, slug: "ac-mailand" },
  };
  for (const [code, tm] of Object.entries(knownFixes)) {
    const v = await verify(tm);
    if (v.ok) {
      updated[code] = tm;
      fixed++;
      console.log("fixed", code, tm.slug, v.n);
    }
  }

  const toResolve = [...clubs.entries()].filter(([code]) => !updated[code]);
  console.log(`Resolving ${toResolve.length} unmapped clubs…`);

  for (const [code, name] of toResolve.slice(0, 120)) {
    const tm = await searchClub(name);
    if (!tm) continue;
    const v = await verify(tm);
    if (v.ok) {
      updated[code] = tm;
      added++;
      console.log("+", code, name, "→", tm.slug, v.n);
    }
  }

  fs.writeFileSync(TM_CLUBS_PATH, JSON.stringify(updated, null, 2));
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
  console.log(`\nDone: ${fixed} fixed, ${added} added, total mapped ${Object.keys(updated).length}`);
}

main().catch(console.error);
