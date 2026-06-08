/**
 * Normalize the three raw FIFA datasets into one per-season lookup the rating
 * pipeline can use offline:
 *
 *   scripts/data/fifa-historical.csv  → sofifa snapshots 2006–2018 (rating_date)
 *   scripts/data/fifa-15-23.csv       → FIFA 15–23 (fifa_version col)
 *   scripts/data/fifa-24.csv          → EA FC 24 (season 2024)
 *
 * Output: scripts/data/fifa-by-season.json
 *   { "2020": [ { name, overall, club, pos }, ... ], ... }
 *
 * Season = squad "end year" (2020 = 2019/20). FIFA edition N ships autumn of
 * season N-1, so season N → FIFA N. For the historical file we pick the snapshot
 * dated nearest to 1 Oct of (season-1), i.e. the autumn ratings of that campaign.
 */
import fs from "fs";
import readline from "readline";

const DATA = "scripts/data";
const OUT = `${DATA}/fifa-by-season.json`;

const HISTORICAL = `${DATA}/fifa-historical.csv`;
const FIFA_24 = `${DATA}/fifa-24.csv`;
// Files in the canonical sofifa schema (fifa_version + short_name + overall …).
// FC 24 uses a different layout and is handled separately by loadFifa24.
const VERSION_FORMAT_FILES = [
  `${DATA}/fifa-15-23.csv`,
  `${DATA}/fifa-25.csv`,
  `${DATA}/fifa-26.csv`,
];

/** Minimal RFC-4180 CSV line parser (handles quotes + embedded commas). */
function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function headerIndex(header, names) {
  const cols = parseCsvLine(header).map((h) => h.trim().toLowerCase());
  const idx = {};
  for (const [key, aliases] of Object.entries(names)) {
    idx[key] = -1;
    for (const a of aliases) {
      const i = cols.indexOf(a);
      if (i !== -1) {
        idx[key] = i;
        break;
      }
    }
  }
  return idx;
}

function pushPlayer(bySeason, season, rec) {
  if (!rec.name || !Number.isFinite(rec.overall)) return;
  if (!bySeason[season]) bySeason[season] = [];
  bySeason[season].push(rec);
}

/** FIFA edition N → season N (FIFA 20 == 2019/20 == season 2020). */
async function loadVersionFormat(bySeason, file) {
  if (!fs.existsSync(file)) {
    console.warn(`  (skip, not found: ${file})`);
    return;
  }
  const rl = readline.createInterface({
    input: fs.createReadStream(file),
  });
  let idx = null;
  for await (const line of rl) {
    if (!idx) {
      idx = headerIndex(line, {
        ver: ["fifa_version"],
        name: ["short_name"],
        long: ["long_name"],
        overall: ["overall"],
        club: ["club_name"],
        pos: ["player_positions"],
      });
      continue;
    }
    const c = parseCsvLine(line);
    const ver = Number(c[idx.ver]);
    if (!Number.isFinite(ver)) continue;
    const season = 2000 + ver; // FIFA 20 → 2020
    pushPlayer(bySeason, String(season), {
      name: c[idx.name] || c[idx.long],
      overall: Number(c[idx.overall]),
      club: c[idx.club] || "",
      pos: (c[idx.pos] || "").split(",")[0].trim(),
    });
  }
}

async function loadFifa24(bySeason) {
  const rl = readline.createInterface({ input: fs.createReadStream(FIFA_24) });
  let idx = null;
  for await (const line of rl) {
    if (!idx) {
      idx = headerIndex(line, {
        name: ["name"],
        overall: ["overall_rating", "overall"],
        club: ["club_name"],
        pos: ["positions"],
      });
      continue;
    }
    const c = parseCsvLine(line);
    pushPlayer(bySeason, "2024", {
      name: c[idx.name],
      overall: Number(c[idx.overall]),
      club: c[idx.club] || "",
      pos: (c[idx.pos] || "").split(",")[0].trim(),
    });
  }
}

/**
 * Historical sofifa snapshots (2006–2018). Each player appears many times across
 * dates; keep, per (name,season), the snapshot nearest autumn of (season-1).
 */
async function loadHistorical(bySeason) {
  const rl = readline.createInterface({
    input: fs.createReadStream(HISTORICAL),
  });
  let idx = null;
  // key: season|name → { overall, club, pos, dist }
  const best = new Map();

  for await (const line of rl) {
    if (!idx) {
      idx = headerIndex(line, {
        name: ["name"],
        overall: ["overall"],
        club: ["team"],
        pos: ["position"],
        date: ["rating_date"],
      });
      continue;
    }
    const c = parseCsvLine(line);
    const overall = Number(c[idx.overall]);
    const name = c[idx.name];
    const date = c[idx.date];
    if (!name || !Number.isFinite(overall) || !date) continue;

    const t = Date.parse(normalizeDate(date));
    if (!Number.isFinite(t)) continue;
    const d = new Date(t);
    // Snapshot belongs to the campaign starting that autumn:
    // Aug-Dec of year Y → season Y+1; Jan-Jul of year Y → season Y.
    const month = d.getUTCMonth(); // 0-based
    const year = d.getUTCFullYear();
    const season = month >= 7 ? year + 1 : year;

    // Distance from the ideal Oct-1 (season-1) anchor.
    const anchor = Date.UTC(season - 1, 9, 1);
    const dist = Math.abs(t - anchor);

    const key = `${season}|${name.toLowerCase()}`;
    const prev = best.get(key);
    if (!prev || dist < prev.dist) {
      best.set(key, {
        overall,
        club: c[idx.club] || "",
        pos: (c[idx.pos] || "").trim(),
        dist,
        season,
        name,
      });
    }
  }

  for (const rec of best.values()) {
    pushPlayer(bySeason, String(rec.season), {
      name: rec.name,
      overall: rec.overall,
      club: rec.club,
      pos: rec.pos,
    });
  }
}

function normalizeDate(s) {
  // Inputs look like "10/25/2013" (M/D/YYYY) or ISO. Normalize M/D/Y → ISO.
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const [, mo, da, yr] = m;
    return `${yr}-${mo.padStart(2, "0")}-${da.padStart(2, "0")}`;
  }
  return s;
}

async function main() {
  const bySeason = {};

  for (const file of VERSION_FORMAT_FILES) {
    console.log(`Loading ${file}…`);
    await loadVersionFormat(bySeason, file);
  }
  console.log("Loading FC 24…");
  await loadFifa24(bySeason);
  console.log("Loading historical 2006–2018 (dedup to nearest snapshot)…");
  await loadHistorical(bySeason);

  // Historical overlaps 15–18 with the dedicated FIFA file; prefer the cleaner
  // FIFA 15–23 source there by de-duplicating per season on name, keeping the
  // first occurrence (FIFA 15–23 / FC24 were loaded first).
  let totalBefore = 0;
  for (const s of Object.keys(bySeason)) {
    totalBefore += bySeason[s].length;
    const seen = new Set();
    bySeason[s] = bySeason[s].filter((p) => {
      const k = p.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  fs.writeFileSync(OUT, JSON.stringify(bySeason));
  const seasons = Object.keys(bySeason)
    .map(Number)
    .sort((a, b) => a - b);
  console.log(`\nWrote ${OUT}`);
  console.log(`Seasons: ${seasons[0]}–${seasons[seasons.length - 1]}`);
  console.log("Players per season:");
  for (const s of seasons) {
    console.log(`  ${s}: ${bySeason[s].length}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
