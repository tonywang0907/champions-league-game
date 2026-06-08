/**
 * Remove junk Wikipedia/RSSSF artifacts from squad index (1992+).
 * Keeps real clubs; drops qualifier codes, player names, garbage strings.
 */
import fs from "fs";
import path from "path";

const INDEX = "public/squads/index.json";
const MIN_SEASON = 1992;

function normalizeName(name) {
  return name
    .replace(/\s+Q(\s+P)*\s*$/i, "")
    .replace(/\s+P(\s+P)*\s*$/i, "")
    .replace(/\s+F\.C\.$/i, "")
    .trim();
}

function isJunk(name) {
  const n = name.trim();
  if (n.length < 3) return true;
  if (/^#/.test(n)) return true;
  if (/footballer|born 19\d\d/i.test(n)) return true;
  if (/^(Q|P|W|S)(\s+(Q|P|W|S|R))*$/i.test(n.replace(/\s+/g, " "))) return true;
  if (/^(Group|Round|Qualifying|Association|Teams entering)/i.test(n)) return true;
  if (/^[A-Z]{1,2}\s+[A-Z]{1,2}(\s+[A-Z]{1,2})+$/.test(n)) return true;
  if (/^(Q\s*){2,}|(P\s*){2,}|(Q\s*P\s*){2,}/i.test(n)) return true;
  if (/^\d/.test(n)) return true;
  return false;
}

const index = JSON.parse(fs.readFileSync(INDEX, "utf8"));
const before = index.length;

const kept = [];
const removed = [];

for (const e of index) {
  if (e.season < MIN_SEASON) {
    kept.push(e);
    continue;
  }
  const name = normalizeName(e.name);
  if (isJunk(name) || isJunk(e.name)) {
    removed.push(e);
    continue;
  }
  kept.push({ ...e, name });
}

// Dedupe club+season after name normalize
const seen = new Set();
const deduped = [];
for (const e of kept) {
  const key = `${e.club}:${e.season}`;
  if (seen.has(key)) continue;
  seen.add(key);
  deduped.push(e);
}

fs.writeFileSync(INDEX, JSON.stringify(deduped, null, 2));
console.log(`Index: ${before} → ${deduped.length} (removed ${removed.length} junk, merged ${kept.length - deduped.length} dupes)`);

// Remove orphan squad files for dropped entries
const valid = new Set(deduped.map((e) => e.slug));
const dir = "public/squads";
let deleted = 0;
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith(".json") || f === "index.json") continue;
  const slug = f.replace(/\.json$/, "");
  if (!valid.has(slug)) {
    fs.unlinkSync(path.join(dir, slug + ".json"));
    deleted++;
  }
}
console.log(`Deleted ${deleted} orphan squad files`);
