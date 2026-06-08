/**
 * Resolve missing FotMob team + league IDs via search API.
 */
import fs from "fs";
import { CLUBS } from "./team-map.mjs";
import fotmobTeams from "./data/fotmob-teams.json" with { type: "json" };
import fotmobLeagues from "./data/fotmob-leagues.json" with { type: "json" };
import { createFotmobHeader } from "./fotmob-auth.mjs";
import { bestNameMatch } from "./rating-match.mjs";

const index = JSON.parse(
  fs.readFileSync("public/squads/index.json", "utf8")
);
const clubs = [...new Set(index.filter((e) => e.season >= 1993).map((e) => e.club))];

const SEARCH_NAMES = {
  APO: "APOEL",
  AUX: "Auxerre",
  BAS: "Basel",
  BES: "Besiktas",
  BMG: "Borussia Monchengladbach",
  BOD: "Bodo Glimt",
  BOR: "Bordeaux",
  CLV: "Cleveland",
  DEP: "Deportivo La Coruna",
  DYN: "Dynamo Kyiv",
  EF: "Eintracht Frankfurt",
  FCK: "FC Copenhagen",
  HAJ: "Hajduk Split",
  IFK: "IFK Goteborg",
  KG: "Kairat",
  KOB: "Kobenhavn",
  LEG: "Legia Warsaw",
  LEI: "Leicester",
  LOK: "Lokomotiv Moscow",
  LU: "Ludogorets",
  MLA: "Malaga",
  NAN: "Nantes",
  PAO: "Panathinaikos",
  PAR_C: "Parma",
  ROS: "Rosenborg",
  RSO: "Real Sociedad",
  S04: "Schalke",
  SPA: "Spartak Moscow",
  SPP: "Sparta Prague",
  STU: "Stuttgart",
  TOR: "Torino",
  WER: "Werder Bremen",
  WOB: "Wolfsburg",
};

async function searchTeam(name) {
  const path = `/api/data/searchapi?term=${encodeURIComponent(name)}`;
  const token = createFotmobHeader(path);
  const res = await fetch(`https://www.fotmob.com${path}`, {
    headers: { "User-Agent": "Mozilla/5.0", "x-mas": token },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const hits = (data?.teams ?? data?.suggestions ?? [])
    .filter((t) => t?.type === "team" || t?.id)
    .map((t) => ({
      id: Number(t.id),
      name: t.name ?? t.title,
    }));
  return bestNameMatch(name, hits, 0.4)?.item ?? hits[0] ?? null;
}

async function teamLeague(teamId) {
  const path = `/api/data/teams?id=${teamId}&tab=overview&type=team`;
  const token = createFotmobHeader(path);
  const res = await fetch(`https://www.fotmob.com${path}`, {
    headers: { "User-Agent": "Mozilla/5.0", "x-mas": token },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.details?.primaryLeagueId ?? null;
}

const teams = { ...fotmobTeams };
const leagues = { ...fotmobLeagues };

for (const club of clubs) {
  if (teams[club] && leagues[club]) continue;
  const name = SEARCH_NAMES[club] ?? CLUBS[club]?.name ?? club;
  console.log(`Resolving ${club} (${name})…`);
  try {
    const hit = await searchTeam(name);
    if (!hit?.id) {
      console.warn(`  no hit`);
      continue;
    }
    teams[club] = hit.id;
    const leagueId = await teamLeague(hit.id);
    if (leagueId) leagues[club] = leagueId;
    console.log(`  -> team ${hit.id} (${hit.name}), league ${leagueId ?? "?"}`);
    await new Promise((r) => setTimeout(r, 400));
  } catch (e) {
    console.warn(`  fail: ${e.message}`);
  }
}

fs.writeFileSync("scripts/data/fotmob-teams.json", JSON.stringify(teams, null, 2) + "\n");
fs.writeFileSync("scripts/data/fotmob-leagues.json", JSON.stringify(leagues, null, 2) + "\n");
console.log("Saved.");
