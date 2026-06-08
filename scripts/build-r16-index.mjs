/**
 * Index UCL knockout-stage teams (1993–2026).
 * 1993: 8 group-stage teams (2×4 groups, straight to final).
 * 1994–2003: quarter-finalists (8 teams; no Round of 16 yet).
 * 2004–2026: Round of 16 (16 teams).
 */
import fs from "fs";
import path from "path";
import { resolveClub } from "./team-map.mjs";

const OUT_DIR = "public/squads";
const OF_BASE =
  "https://raw.githubusercontent.com/openfootball/champions-league/master";
const MIN_SEASON = 1993;
const MAX_SEASON = 2026;
const R16_FROM = 2004;

const bySeason = new Map();

function addTeam(season, rawName) {
  if (season < MIN_SEASON || season > MAX_SEASON) return;
  const clean = rawName
    .replace(/\uFFFD/g, "")
    .replace(/\s*\([A-Z]{2,3}\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || clean.length < 3) return;
  if (!bySeason.has(season)) bySeason.set(season, new Set());
  bySeason.get(season).add(clean);
}

function parseMatchLines(block, season) {
  const re =
    /(?:^|\n)\s*(?:\d{2}:\d{2}\s+)?([^\n(]+?)\s+\([A-Z]{2,3}\)\s+v\s+([^\n(]+?)\s+\([A-Z]{2,3}\)/g;
  let m;
  let n = 0;
  while ((m = re.exec(block))) {
    addTeam(season, m[1].trim());
    addTeam(season, m[2].trim());
    n += 2;
  }
  return n;
}

function parseOpenFootballR16(txt, season) {
  const start = txt.search(/▪ (?:Finals, )?Round of 16/i);
  if (start < 0) return 0;
  const rest = txt.slice(start);
  const end = rest.search(/▪ (?:Finals, )?Quarterfinals/i);
  const block = end > 0 ? rest.slice(0, end) : rest.slice(0, 6000);
  return parseMatchLines(block, season);
}

function championsLeagueSlice(html) {
  const startMarkers = [
    /Champions'?s? League Group [A-Z]/i,
    /UEFA Champions'?s? League Group/i,
    /<h2[^>]*>[^<]*UEFA Champions League/i,
    /UEFA Champions League 20\d\d/i,
    /First Round\.\s*\nByes:.*(?:Real Madrid|Juventus|Barcelona)/i,
    /First Round[\s\S]{0,80}Byes:/i,
  ];
  let start = -1;
  for (const re of startMarkers) {
    const m = html.match(re);
    if (m) {
      start = m.index;
      break;
    }
  }
  if (start < 0) {
    const i = html.search(/UEFA Champions League/i);
    start = i >= 0 ? i : 0;
  }

  const rest = html.slice(start);
  const qfPos = rest.search(/Quarter-Finals|1\/8 Finals/i);
  const endHits = [
    rest.search(/<h2[^>]*>[^<]*Cup Winners/i),
    rest.search(/Cup Winners' Cup 19/i),
    rest.search(/<h2[^>]*>[^<]*UEFA Cup 19/i),
  ].filter((i) => i > 0 && (!qfPos || i > qfPos + 300));
  const end = endHits.length > 0 ? Math.min(...endHits) : rest.length;
  return rest.slice(0, end);
}

function htmlToLines(block) {
  return block
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .split("\n");
}

const RSSSF_LINE_RES = [
  /^(.+?)\s{2,}([A-Z][a-z]{2,3})\s{2,}(.+?)\s{2,}([A-Z][a-z]{2,3})\s{2,}(\d+-\d+)/,
  /^(.+?)\s{2,}([A-Z][a-z]{2,3})\s{2,}(.+?)\s{2,}([A-Z][a-z]{2,3})\s{2,}((?:\d+-\d+[*a-z]?(?:p)?\s*)+)$/,
  /^(.+?)\s+([A-Z][a-z]{2,3})\s+(.+?)\s{2,}([A-Z][a-z]{2,3})\s{2,}(\d+-\d+)/,
  /^(.+?)\s+([A-Z][a-z]{2,3})\s+(.+?)\s{2,}([A-Z][a-z]{2,3})\s{2,}((?:\d+-\d+[*a-z]?(?:p)?\s*)+)$/,
];

function extractRsssfMatchTeams(block) {
  const teams = new Set();
  for (const line of htmlToLines(block)) {
    const trimmed = line.trim();
    if (!trimmed || !/^[A-Z]/.test(trimmed)) continue;
    const m = RSSSF_LINE_RES.map((re) => line.match(re)).find(Boolean);
    if (!m) continue;
    teams.add(m[1].trim());
    teams.add(m[3].trim());
  }
  return teams;
}

function parseRsssfMatchBlock(block, season) {
  const teams = extractRsssfMatchTeams(block);
  for (const t of teams) addTeam(season, t);
  return teams.size;
}

function parseRsssfStage(html, season, stageLabel, endLabel) {
  const slice = championsLeagueSlice(html);
  const start = slice.search(new RegExp(stageLabel, "i"));
  if (start < 0) return 0;
  const rest = slice.slice(start);
  const end = rest.search(new RegExp(endLabel, "i"));
  const block = end > 0 ? rest.slice(0, end) : rest.slice(0, 10000);
  return parseRsssfMatchBlock(block, season);
}

function parseRsssfR16(html, season) {
  return parseRsssfStage(
    html,
    season,
    "1/8 Finals",
    "Quarter-Finals|Quarter-finals"
  );
}

function parseRsssfQF(html, season) {
  const slice = championsLeagueSlice(html);
  const re = /Quarter-Finals[^\n]*/gi;
  let m;
  while ((m = re.exec(slice))) {
    const rest = slice.slice(m.index);
    const end = rest.search(/Semi-Finals|Semi-finals/i);
    if (end < 0) continue;
    const teams = extractRsssfMatchTeams(rest.slice(0, end));
    if (teams.size !== 8) continue;
    for (const t of teams) addTeam(season, t);
    return 8;
  }
  return 0;
}

function parseRsssf1993Groups(html, season) {
  const slice = championsLeagueSlice(html);
  const text = htmlToLines(slice).join("\n");
  const standingRe =
    /^([A-Za-z][A-Za-z0-9 ().'\-\u00C0-\u024F\uFFFD/]{2,40})\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s*$/;
  let n = 0;
  for (const line of text.split("\n")) {
    const m = line.trim().match(standingRe);
    if (!m) continue;
    const name = m[1]
      .trim()
      .replace(/\s+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/Moskva/gi, "Moscow");
    addTeam(season, name);
    n++;
  }
  return n;
}

function rsssfSeasonUrl(endYear) {
  const start = endYear - 1;
  const yy = String(endYear).slice(2).padStart(2, "0");
  return `https://www.rsssf.org/ec/ec${start}${yy}.html`;
}

async function loadOpenFootball() {
  for (let y = 2011; y <= 2025; y++) {
    const folder = `${y}-${String(y + 1).slice(2)}`;
    const season = 2000 + parseInt(folder.split("-")[1], 10);
    const res = await fetch(`${OF_BASE}/${folder}/cl.txt`);
    if (!res.ok) continue;
    const n = parseOpenFootballR16(await res.text(), season);
    console.log(`openfootball ${folder} → ${bySeason.get(season)?.size ?? 0} teams`);
  }
}

async function loadRsssf() {
  for (let y = MIN_SEASON; y <= 2011; y++) {
    const res = await fetch(rsssfSeasonUrl(y));
    if (!res.ok) {
      console.warn("rsssf skip", y);
      continue;
    }
    const before = bySeason.get(y)?.size ?? 0;
    const html = await res.text();
    if (y === 1993) parseRsssf1993Groups(html, y);
    else if (y < R16_FROM) parseRsssfQF(html, y);
    else parseRsssfR16(html, y);
    const label = y === 1993 ? "groups" : y < R16_FROM ? "QF" : "R16";
    console.log(
      `rsssf ${y - 1}/${String(y).slice(2)} (${label}) → ${(bySeason.get(y)?.size ?? 0) - before} slots, ${bySeason.get(y)?.size ?? 0} teams`
    );
    await new Promise((r) => setTimeout(r, 200));
  }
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
      entries.push({ club: code, season, slug: `${code}-${season}`, name });
    }
  }
  return entries.sort((a, b) => a.season - b.season || a.club.localeCompare(b.club));
}

async function main() {
  console.log(`Building UCL knockout index (${MIN_SEASON}–${MAX_SEASON})…`);
  await loadRsssf();
  await loadOpenFootball();

  const index = buildIndex();
  console.log(`\n${index.length} entries, ${bySeason.size} seasons`);
  for (const [s, t] of [...bySeason.entries()].sort((a, b) => a[0] - b[0])) {
    console.log(`  ${s}: ${t.size} teams → ${index.filter((e) => e.season === s).length} indexed`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "index.json"), JSON.stringify(index, null, 2));

  const valid = new Set(index.map((e) => e.slug));
  let pruned = 0;
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (!f.endsWith(".json") || f === "index.json") continue;
    const slug = f.replace(/\.json$/, "");
    if (!valid.has(slug)) {
      fs.unlinkSync(path.join(OUT_DIR, f));
      pruned++;
    }
  }
  console.log(`Pruned ${pruned} non-R16 squad files`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
