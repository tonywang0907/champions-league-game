/**
 * Builds complete current-season squads from the offline FIFA 26 dataset
 * (scripts/data/fifa-26.csv) for clubs whose Transfermarkt scrape is partial.
 * Writes proper squad files matching the existing schema so they slot straight
 * into the roll. Run: node scripts/import-fifa26-squads.mjs
 */
import fs from "fs";

const CSV = "scripts/data/fifa-26.csv";
const OUT_DIR = "public/squads";

// club code -> { fifaClub, season, name }. fifaClub must match club_name exactly.
const TARGETS = [
  { code: "ARS", fifaClub: "Arsenal", season: 2026, name: "Arsenal" },
  { code: "ATA", fifaClub: "Atalanta", season: 2026, name: "Atalanta" },
  { code: "ATM", fifaClub: "Atlético Madrid", season: 2026, name: "Atlético Madrid" },
  { code: "BAR", fifaClub: "FC Barcelona", season: 2026, name: "Barcelona" },
  { code: "BAY", fifaClub: "FC Bayern München", season: 2026, name: "Bayern Munich" },
  { code: "CHE", fifaClub: "Chelsea", season: 2026, name: "Chelsea" },
  { code: "LEV", fifaClub: "Bayer 04 Leverkusen", season: 2026, name: "Bayer Leverkusen" },
  { code: "LIV", fifaClub: "Liverpool", season: 2026, name: "Liverpool" },
  { code: "MCI", fifaClub: "Manchester City", season: 2026, name: "Man City" },
  { code: "PSG", fifaClub: "Paris Saint-Germain", season: 2026, name: "Paris SG" },
  { code: "RMA", fifaClub: "Real Madrid", season: 2026, name: "Real Madrid" },
  { code: "SCP", fifaClub: "Sporting CP", season: 2026, name: "Sporting CP" },
  // Leicester 2017 fix is handled by re-scrape (correct TM id), not here.
];

// FIFA position token -> repo position code
const FIFA_POS = {
  GK: "GOL",
  CB: "ZAG",
  RB: "LD",
  LB: "LE",
  RWB: "LD",
  LWB: "LE",
  CDM: "MEI",
  CM: "MEI",
  CAM: "MEI",
  RM: "MD",
  LM: "ME",
  RW: "PD",
  LW: "PE",
  CF: "CA",
  ST: "CA",
};
const LINE = { GOL: "GOL", LD: "DEF", ZAG: "DEF", LE: "DEF", MD: "MID", ME: "MID", MEI: "MID", PD: "ATT", CA: "ATT", PE: "ATT" };

function parse(line) {
  const out = [];
  let cur = "", q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const lines = fs.readFileSync(CSV, "utf8").split("\n");
const H = lines[0].split(",");
const ci = (n) => H.indexOf(n);
const COL = {
  id: ci("player_id"),
  short: ci("short_name"),
  long: ci("long_name"),
  pos: ci("player_positions"),
  ovr: ci("overall"),
  club: ci("club_name"),
  num: ci("club_jersey_number"),
};

// Index rows by club_name once.
const byClub = new Map();
for (let i = 1; i < lines.length; i++) {
  if (!lines[i]) continue;
  const c = parse(lines[i]);
  const club = c[COL.club];
  if (!club) continue;
  if (!byClub.has(club)) byClub.set(club, []);
  byClub.get(club).push(c);
}

function slugifyName(name, id) {
  const s = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${s}-${id}`;
}

let written = 0;
for (const t of TARGETS) {
  const rows = byClub.get(t.fifaClub);
  if (!rows || rows.length === 0) {
    console.warn(`  ! no FIFA rows for ${t.fifaClub} (${t.code})`);
    continue;
  }
  const squad = rows.map((c) => {
    const tokens = (c[COL.pos] || "").replace(/"/g, "").split(/[;,|]/).map((x) => x.trim()).filter(Boolean);
    const positions = [...new Set(tokens.map((tk) => FIFA_POS[tk]).filter(Boolean))];
    if (positions.length === 0) positions.push("MEI");
    const force = Number(c[COL.ovr]) || 62;
    const name = (c[COL.short] || c[COL.long] || "").trim();
    // A wide player FIFA lists as LM/RM (→ ME/MD = MID) but who also plays
    // LW/RW (→ PE/PD = ATT) is really a forward — categorise as ATT.
    let category = LINE[positions[0]] ?? "MID";
    if (category === "MID" && positions.some((p) => p === "PE" || p === "PD")) {
      category = "ATT";
    }
    return {
      playerId: slugifyName(name, c[COL.id]),
      name,
      club: t.code,
      season: t.season,
      category,
      positions,
      number: Number(c[COL.num]) || 0,
      force,
      legend: force >= 91,
      ratingSource: "fifa26",
    };
  }).filter((p) => p.name);

  squad.sort((a, b) => b.force - a.force);
  const file = `${OUT_DIR}/${t.code}-${t.season}.json`;
  fs.writeFileSync(file, JSON.stringify({ club: t.code, season: t.season, name: t.name, squad }, null, 2) + "\n");
  const cats = { GOL: 0, DEF: 0, MID: 0, ATT: 0 };
  for (const p of squad) cats[p.category]++;
  console.log(`  ${t.code}-${t.season}: ${squad.length} players ${JSON.stringify(cats)}`);
  written++;
}
console.log(`\nWrote ${written} squad files from FIFA 26.`);
