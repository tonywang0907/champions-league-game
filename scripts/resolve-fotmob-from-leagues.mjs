import fs from "fs";
import { CLUBS } from "./team-map.mjs";
import { createFotmobHeader } from "./fotmob-auth.mjs";
import { bestNameMatch } from "./rating-match.mjs";
import fotmobTeams from "./data/fotmob-teams.json" with { type: "json" };
import fotmobLeagues from "./data/fotmob-leagues.json" with { type: "json" };

const LEAGUE_IDS = [
  47, 87, 54, 55, 53, 61, 57, 64, 40, 71, 75, 38, 178, 182, 121, 122, 252, 68, 69, 70, 72, 73, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 179, 180, 181, 183, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 253, 254, 255, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267, 268, 269, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300,
];

const SEARCH_ALIASES = {
  PAR_C: "Parma",
  LU: "Ludogorets Razgrad",
  KOB: "FC Copenhagen",
  FCK: "FC Copenhagen",
  CLV: "Celta Vigo",
  BMG: "Borussia Monchengladbach",
  BOD: "Bodo Glimt",
  IFK: "IFK Goteborg",
  HAJ: "Hajduk Split",
  SPA: "Spartak Moscow",
  SPP: "Sparta Prague",
  APO: "APOEL Nicosia",
  KG: "Kairat Almaty",
  MLA: "Malaga",
  DEP: "Deportivo La Coruna",
  BES: "Besiktas",
  DYN: "Dynamo Kyiv",
  LOK: "Lokomotiv Moscow",
  ROS: "Rosenborg",
  LEG: "Legia Warszawa",
  BAS: "FC Basel",
  AUX: "Auxerre",
  NAN: "Nantes",
  TOR: "Torino",
  PAO: "Panathinaikos",
  RSO: "Real Sociedad",
  STU: "VfB Stuttgart",
  WER: "Werder Bremen",
  S04: "Schalke 04",
  WOB: "Wolfsburg",
  LEI: "Leicester City",
  BOR: "Bordeaux",
  EF: "Eintracht Frankfurt",
};

const index = JSON.parse(fs.readFileSync("public/squads/index.json", "utf8"));
const clubs = [...new Set(index.filter((e) => e.season >= 1993).map((e) => e.club))];

const teams = { ...fotmobTeams };
const leagues = { ...fotmobLeagues };
const pool = [];

async function fetchLeagueTeams(leagueId) {
  const path = `/api/data/leagues?id=${leagueId}&tab=overview&season=2024/2025`;
  const token = createFotmobHeader(path);
  const res = await fetch(`https://www.fotmob.com${path}`, {
    headers: { "User-Agent": "Mozilla/5.0", "x-mas": token },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const rows =
    data?.table?.[0]?.data?.table?.all ??
    data?.table?.[0]?.data?.table?.total ??
    [];
  return rows.map((r) => ({
    id: r.id,
    name: r.name?.replace(/<[^>]+>/g, "").trim(),
    leagueId,
  }));
}

// Start with allLeagues list (lighter)
const allPath = "/api/data/allLeagues?locale=EN&country=ENG";
const token = createFotmobHeader(allPath);
const allRes = await fetch(`https://www.fotmob.com${allPath}`, {
  headers: { "User-Agent": "Mozilla/5.0", "x-mas": token },
});
const allData = await allRes.json();

const leagueIds = new Set();
for (const block of allData?.popular ?? []) {
  for (const l of block.leagues ?? []) leagueIds.add(l.id);
}
for (const block of allData?.countries ?? []) {
  for (const l of block.leagues ?? []) leagueIds.add(l.id);
}

console.log(`Scanning ${leagueIds.size} leagues…`);

for (const leagueId of leagueIds) {
  try {
    const rows = await fetchLeagueTeams(leagueId);
    pool.push(...rows);
    await new Promise((r) => setTimeout(r, 120));
  } catch {
    // skip
  }
}

console.log(`Pool: ${pool.length} teams`);

for (const club of clubs) {
  if (teams[club] && leagues[club]) continue;
  const name = SEARCH_ALIASES[club] ?? CLUBS[club]?.name ?? club;
  const hit = bestNameMatch(name, pool, 0.45);
  if (hit?.item) {
    teams[club] = hit.item.id;
    leagues[club] = hit.item.leagueId;
    console.log(`${club} -> ${hit.item.name} (${hit.item.id}) league ${hit.item.leagueId}`);
  } else {
    console.warn(`MISS ${club} (${name})`);
  }
}

fs.writeFileSync("scripts/data/fotmob-teams.json", JSON.stringify(teams, null, 2) + "\n");
fs.writeFileSync("scripts/data/fotmob-leagues.json", JSON.stringify(leagues, null, 2) + "\n");
