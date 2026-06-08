// Flags index entries that should NOT appear in the roll, by setting
// `rated: false`. With FIFA_ONLY (the default), a team is playable ONLY when
// every player is rated from a FIFA dataset (see FINISHED_TEAMS.md). Otherwise
// it is flagged when it is fully unrated or structurally incomplete.
// Keep this in sync with topStarters()/STARTER_CAPS in src/lib/squads.ts.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const SQUADS_DIR = join(process.cwd(), "public", "squads");
const INDEX_PATH = join(SQUADS_DIR, "index.json");

// Restrict the roll to teams whose entire squad is FIFA-rated. Set false (or
// run with --allow-estimates) to fall back to the looser "has real ratings"
// rule that also admits FotMob/estimate-mix teams.
const FIFA_ONLY = !process.argv.includes("--allow-estimates");
const FIFA_SOURCES = new Set(["fifa", "fifa26"]);

// Looser check (used when FIFA_ONLY is off): a team counts as rated if it has
// any real-source rating, or a clearly-real force (>=75) for re-scraped squads
// that lost their source tag.
const REAL_SOURCES = new Set(["fifa", "fifa26", "fotmob", "sofifa"]);
const RATED_FORCE_FLOOR = 75;

function teamIsRated(squad) {
  if (FIFA_ONLY) {
    // every player must come from a FIFA dataset
    return squad.length > 0 && squad.every((p) => FIFA_SOURCES.has(p.ratingSource));
  }
  if (squad.some((p) => REAL_SOURCES.has(p.ratingSource))) return true;
  return squad.some((p) => (p.force ?? 0) >= RATED_FORCE_FLOOR);
}

const STARTER_CAPS = { GOL: 2, DEF: 6, MID: 7, ATT: 5 };
const NEED = { GOL: 1, DEF: 4, MID: 5, ATT: 3 };

function topStarters(squad) {
  const byCat = {};
  for (const p of squad) (byCat[p.category ?? "MID"] ??= []).push(p);
  const kept = [];
  for (const [cat, players] of Object.entries(byCat)) {
    players.sort((a, b) => b.force - a.force);
    kept.push(...players.slice(0, STARTER_CAPS[cat] ?? 5));
  }
  return kept;
}

const index = JSON.parse(readFileSync(INDEX_PATH, "utf8"));
let unrated = 0;
let incomplete = 0;
let missing = 0;

for (const entry of index) {
  const file = join(SQUADS_DIR, `${entry.slug}.json`);
  if (!existsSync(file)) {
    missing++;
    entry.rated = false;
    continue;
  }
  const squad = JSON.parse(readFileSync(file, "utf8")).squad ?? [];

  if (!teamIsRated(squad)) {
    entry.rated = false;
    unrated++;
    continue;
  }

  // Can the trimmed starters fill every formation?
  const starters = topStarters(squad);
  const counts = { GOL: 0, DEF: 0, MID: 0, ATT: 0 };
  for (const p of starters) counts[p.category] = (counts[p.category] ?? 0) + 1;
  const playable = Object.keys(NEED).every((cat) => counts[cat] >= NEED[cat]);

  if (playable) {
    delete entry.rated;
  } else {
    entry.rated = false;
    incomplete++;
  }
}

writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2) + "\n");
console.log(
  `Hidden from roll: ${unrated} fully-unrated, ${incomplete} incomplete, ` +
    `${missing} missing — of ${index.length} total.`
);
