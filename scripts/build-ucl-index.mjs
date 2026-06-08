import fs from "fs";
import path from "path";
import {
  CLUBS,
  resolveClub,
  seasonFromOpenFootball,
  seasonFromRsssf,
} from "./team-map.mjs";

const OUT_DIR = "public/squads";
const OF_BASE =
  "https://raw.githubusercontent.com/openfootball/champions-league/master";

/** season → Set of raw team names */
const bySeason = new Map();

function addTeam(season, rawName) {
  if (!rawName || season < 1956 || season > 2026) return;
  const clean = rawName
    .replace(/\s*\([A-Z]{2,3}\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || clean.startsWith("#")) return;
  if (!bySeason.has(season)) bySeason.set(season, new Set());
  bySeason.get(season).add(clean);
}

function parseOpenFootball(txt) {
  const teams = new Set();
  const finalsIdx = txt.search(/▪ Finals|▪ Playoffs/);
  const block = finalsIdx >= 0 ? txt.slice(0, finalsIdx) : txt;

  const re = /(.+?)\s+\([A-Z]{2,3}\)\s+v\s+(.+?)\s+\([A-Z]{2,3}\)/g;
  let m;
  while ((m = re.exec(block))) {
    const a = m[1].replace(/^\d{2}:\d{2}\s+/, "").trim();
    const b = m[2].trim();
    if (a && b) {
      teams.add(a);
      teams.add(b);
    }
  }
  return teams;
}

async function loadOpenFootball() {
  for (let y = 2011; y <= 2025; y++) {
    const folder = `${y}-${String(y + 1).slice(2)}`;
    const url = `${OF_BASE}/${folder}/cl.txt`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.warn("skip OF", folder, res.status);
        continue;
      }
      const txt = await res.text();
      const season = seasonFromOpenFootball(folder);
      const teams = parseOpenFootball(txt);
      for (const t of teams) addTeam(season, t);
      console.log(`openfootball ${folder} → ${teams.size} teams (season ${season})`);
    } catch (e) {
      console.warn("openfootball error", folder, e.message);
    }
  }
}

function extractWikiTeams(wt) {
  const teams = new Set();
  const rowRe =
    /\|\s*(?:scope="row"\s*)?(?:\{\{flagicon[^}]*\}\}\s*)?\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  let m;
  while ((m = rowRe.exec(wt))) {
    const name = m[1].trim();
    if (
      name.startsWith("#") ||
      /^(Group|Round|Qualifying|Association|Teams entering|Notes|TH |Q\d)/i.test(name)
    )
      continue;
    teams.add(name);
  }
  return teams;
}

async function loadWikipediaSeason(endYear) {
  const start = endYear - 1;
  const shortEnd = String(endYear).slice(2);
  const titles = [
    `${start}–${shortEnd} UEFA Champions League`,
    `${start}-${shortEnd} UEFA Champions League`,
  ];
  for (const title of titles) {
    const page = encodeURIComponent(title);
    const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${page}&prop=wikitext&format=json`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const j = await res.json();
      if (!j.parse?.wikitext?.["*"]) continue;
      const teams = extractWikiTeams(j.parse.wikitext["*"]);
      for (const t of teams) addTeam(endYear, t);
      console.log(`wikipedia ${start}/${shortEnd} → ${teams.size} teams`);
      return teams.size;
    } catch (e) {
      console.warn("wiki error", title, e.message);
    }
  }
  console.warn(`wikipedia ${start}/${shortEnd} → FAILED`);
  return 0;
}

async function loadWikipedia() {
  for (let y = 1993; y <= 1998; y++) {
    await loadWikipediaSeason(y);
    await new Promise((r) => setTimeout(r, 500));
  }
}

function rsssfSeasonUrl(endYear) {
  const start = endYear - 1;
  const yy = String(endYear).slice(2).padStart(2, "0");
  return `https://www.rsssf.org/ec/ec${start}${yy}.html`;
}

function parseRsssfSeasonPage(html, endYear) {
  const pre = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/gi);
  if (!pre) return 0;
  const teams = new Set();
  const groupRe =
    /^\s*\w{3}\s+\d+:\s+(.+?)\s+\(\d+\)\s+\d+\s+(.+?)\s+\(\d+\)\s+\d+/;
  const qualRe =
    /^([A-Z][A-Za-z0-9 ().,'\-\u00C0-\u024F]{2,}?)\s{2,}([A-Z][a-z]{2,3})\s{2,}([A-Z][A-Za-z0-9 ().,'\-\u00C0-\u024F]{2,}?)\s{2,}([A-Z][a-z]{2,3})\s{2,}(\d+-\d+)/;

  for (const block of pre) {
    const text = block.replace(/<\/?pre[^>]*>/gi, "");
    for (const line of text.split("\n")) {
      if (line.trim().startsWith("[")) continue;
      const mm = line.match(groupRe);
      if (mm) {
        teams.add(mm[1].trim());
        teams.add(mm[2].trim());
        continue;
      }
      const qm = line.match(qualRe);
      if (qm) {
        teams.add(qm[1].trim());
        teams.add(qm[3].trim());
      }
    }
  }
  for (const t of teams) addTeam(endYear, t);
  return teams.size;
}

async function loadRsssfSeasons() {
  for (let y = 1999; y <= 2011; y++) {
    const url = rsssfSeasonUrl(y);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.warn("rsssf season", y, res.status);
        continue;
      }
      const html = await res.text();
      const n = parseRsssfSeasonPage(html, y);
      console.log(`rsssf ${y - 1}/${String(y).slice(2)} → ${n} teams`);
      await new Promise((r) => setTimeout(r, 300));
    } catch (e) {
      console.warn("rsssf season error", y, e.message);
    }
  }
}

function parseRsssf(text) {
  const lines = text.split("\n");
  let inEc = false;
  for (const line of lines) {
    if (line.includes("Champions Cup") && line.includes("====")) {
      inEc = true;
      continue;
    }
    if (inEc && line.includes("====") && !line.includes("Champions Cup")) break;
    if (!inEc || !line.trim() || line.startsWith("  ") === false) {
      if (inEc && /^  [A-Z]/.test(line) && !line.includes("|")) continue;
    }
    if (!line.includes("|")) continue;
    const [left] = line.split("|");
    const trimmed = left.trim();
    if (!trimmed || /^[A-Z][a-z]+/.test(trimmed) === false && !/^\d/.test(trimmed))
      continue;

    const yearMatch = trimmed.match(/(\d{2}[#:.\-+a-z]*)/g);
    if (!yearMatch) continue;

    const namePart = trimmed.replace(/\d{2}[#:.\-+a-z]*/g, "").trim();
    if (!namePart || namePart.length < 3) continue;

    for (const token of yearMatch) {
      const yy = token.match(/^(\d{2})/)?.[1];
      if (!yy) continue;
      const season = seasonFromRsssf(yy);
      if (season >= 1956 && season <= 1992) addTeam(season, namePart);
    }
  }
}

async function loadRsssf() {
  const url = "https://www.rsssf.org/ec/ecparticipants.html";
  const res = await fetch(url);
  if (!res.ok) throw new Error("RSSSF fetch failed");
  const html = await res.text();
  const pre = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1];
  if (!pre) throw new Error("RSSSF pre block not found");
  parseRsssf(pre);
  console.log("rsssf parsed, seasons:", [...bySeason.keys()].filter((s) => s < 1993).length);
}

const POSITIONS = [
  ["GOL", "GK"],
  ["LD", "RB"],
  ["ZAG", "CB"],
  ["ZAG", "CB2"],
  ["LE", "LB"],
  ["MEI", "CM"],
  ["MEI", "CM2"],
  ["MEI", "CM3"],
  ["PD", "RW"],
  ["CA", "ST"],
  ["PE", "LW"],
  ["MEI", "DM"],
  ["ZAG", "CB3"],
  ["ME", "LM"],
  ["MD", "RM"],
];

function eraForce(season, tier, slot) {
  const era = Math.min(1, Math.max(0, (season - 1956) / 70));
  const base = [82, 78, 74, 70][tier - 1] ?? 68;
  const spread = 12 - slot;
  return Math.min(99, Math.max(62, Math.round(base + spread * 0.8 + era * 6)));
}

function makeGenericSquad(club, season, displayName) {
  const tier = CLUBS[club]?.tier ?? 4;
  return {
    club,
    season,
    name: displayName,
    squad: POSITIONS.map(([pos, label], i) => ({
      playerId: `${club.toLowerCase()}-${label.toLowerCase()}-${season}`,
      name: `${displayName} ${label}`,
      club,
      season,
      positions: [pos],
      number: i + 1,
      force: eraForce(season, tier, i),
      legend: i < 2 && tier <= 2,
    })),
  };
}

function buildIndex() {
  const entries = [];
  const seen = new Set();

  for (const [season, names] of [...bySeason.entries()].sort((a, b) => a[0] - b[0])) {
    for (const raw of names) {
      const { code, name } = resolveClub(raw);
      const key = `${code}:${season}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({
        club: code,
        season,
        slug: `${code}-${season}`,
        name,
      });
    }
  }
  return entries.sort((a, b) => a.season - b.season || a.club.localeCompare(b.club));
}

const INDEX_ONLY = process.argv.includes("--index-only");

async function main() {
  console.log("Loading participants…");
  await loadRsssf();
  await loadWikipedia();
  await loadRsssfSeasons();
  await loadOpenFootball();

  let rawPairs = 0;
  for (const [, names] of bySeason) rawPairs += names.size;
  console.log(`Building index from ${bySeason.size} seasons, ${rawPairs} raw team slots…`);

  const index = buildIndex();
  console.log(`\nTotal entries: ${index.length}`);
  console.log(
    "Per season:",
    [...bySeason.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([s, t]) => `${s}:${t.size}`)
      .join(", ")
  );

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "index.json"), JSON.stringify(index, null, 2));

  if (INDEX_ONLY) {
    console.log("(--index-only: skipped squad file writes)");
    return;
  }

  let wrote = 0;
  let skipped = 0;
  for (let i = 0; i < index.length; i++) {
    const entry = index[i];
    const file = path.join(OUT_DIR, `${entry.slug}.json`);
    if (fs.existsSync(file)) {
      skipped++;
      continue;
    }
    fs.writeFileSync(
      file,
      JSON.stringify(makeGenericSquad(entry.club, entry.season, entry.name))
    );
    wrote++;
    if (wrote % 250 === 0) console.log(`  wrote ${wrote} squads…`);
  }
  console.log(`Squads: ${wrote} new, ${skipped} kept (existing)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
