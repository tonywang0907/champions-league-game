/** Transfermarkt fetch + parse helpers */

import fs from "fs";
import path from "path";
import {
  buildCohortCurves,
  parseMarketValueEuroM,
  playerForceFields,
  positionCategory,
} from "./rating-curves.mjs";

export { buildCohortCurves, marketValueToForce, positionCategory } from "./rating-curves.mjs";

const UA = "ucl-7-0-squad-fetch/1.0 (+local build script)";

const POS_MAP = {
  goalkeeper: "GOL",
  "centre-back": "ZAG",
  "left-back": "LE",
  "right-back": "LD",
  "defensive midfield": "MEI",
  "central midfield": "MEI",
  "attacking midfield": "MEI",
  "left midfield": "ME",
  "right midfield": "MD",
  "left winger": "PE",
  "right winger": "PD",
  "centre-forward": "CA",
  "second striker": "CA",
};

export function tmSaisonId(seasonEndYear) {
  return seasonEndYear - 1;
}

export function mapPosition(tmPos) {
  const key = tmPos.trim().toLowerCase();
  return POS_MAP[key] ?? "MEI";
}

export async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

export function parseSquadHtml(html) {
  const players = [];
  const rows = html.split(/<tr class="(?:odd|even)">/).slice(1);

  for (const row of rows) {
    const numM = row.match(/rn_nummer>(\d+)</);
    const nameM = row.match(
      /profil\/spieler\/(\d+)"[^>]*>\s*([^<]+?)\s*<\/a>/i
    );
    const posM = row.match(
      /<table class="inline-table">[\s\S]*?<\/tr>\s*<tr>\s*<td>\s*([^<]+?)\s*<\/td>/i
    );
    if (!nameM) continue;

    const name = nameM[2].replace(/\s+/g, " ").trim();
    if (!name) continue;

    const mvM = row.match(/class="rechts hauptlink">[^<]*<a[^>]*>([^<]+)<\/a>/i);

    players.push({
      tmId: nameM[1],
      name,
      number: numM ? Number(numM[1]) : players.length + 1,
      tmPos: posM?.[1]?.trim() ?? "Central Midfield",
      marketValue: mvM?.[1]?.trim(),
    });
  }
  return players;
}

export function slugify(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isGenericSquadFile(data) {
  if (!data?.squad?.length) return true;
  const genericId = new RegExp(
    `^${data.club.toLowerCase()}-[a-z0-9]+-${data.season}$`
  );
  return data.squad.every((p) => genericId.test(p.playerId));
}

export function toSquadFile(entry, tmPlayers, curves = null) {
  const squad = tmPlayers.map((p, i) => {
    const pos = mapPosition(p.tmPos);
    const { category, force, legend } = playerForceFields(
      {
        marketValue: p.marketValue,
        season: entry.season,
        positions: [pos],
      },
      curves
    );
    const row = {
      playerId: `${slugify(p.name)}-${p.tmId}`,
      name: p.name,
      club: entry.club,
      season: entry.season,
      category,
      positions: [pos],
      number: p.number || i + 1,
      force,
      legend,
    };
    if (p.marketValue) row.marketValue = p.marketValue;
    return row;
  });
  return { club: entry.club, season: entry.season, name: entry.name, squad };
}

export function collectRatingRecords(squadFiles) {
  const records = [];
  for (const { season, squad } of squadFiles) {
    for (const p of squad) {
      const pos = p.positions?.[0] ?? "MEI";
      records.push({
        season,
        category: p.category ?? positionCategory(pos),
        valueEuroM: parseMarketValueEuroM(p.marketValue),
      });
    }
  }
  return records;
}

export function rebuildAllSquadForces(outDir, index) {
  const squadFiles = [];
  for (const entry of index) {
    const file = path.join(outDir, `${entry.slug}.json`);
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      squadFiles.push({ entry, data });
    } catch {
      // skip missing
    }
  }

  const records = collectRatingRecords(
    squadFiles.map(({ data }) => ({ season: data.season, squad: data.squad }))
  );
  const curves = buildCohortCurves(records);

  let updated = 0;
  for (const { entry, data } of squadFiles) {
    let changed = false;
    for (const p of data.squad) {
      const { category, force, legend } = playerForceFields(
        {
          marketValue: p.marketValue,
          season: entry.season,
          positions: p.positions,
        },
        curves
      );
      const keepExternal = p.ratingSource && p.rawRating != null;
      const nextForce = keepExternal ? p.force : force;
      const nextLegend = keepExternal ? p.legend : legend;
      if (
        p.category !== category ||
        p.force !== nextForce ||
        p.legend !== nextLegend
      ) {
        p.category = category;
        if (!keepExternal) {
          p.force = force;
          p.legend = legend;
        }
        changed = true;
        updated++;
      }
    }
    if (changed) {
      fs.writeFileSync(
        path.join(outDir, `${entry.slug}.json`),
        JSON.stringify(data, null, 2) + "\n"
      );
    }
  }

  return { updated, cohorts: curves.size };
}
