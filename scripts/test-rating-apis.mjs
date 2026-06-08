/** Quick smoke test for FotMob / SoFIFA connectivity. */
import { resolveFotmobRatingsForSquad } from "./fotmob-client.mjs";
import { fetchSofifaSquad } from "./sofifa-client.mjs";
import fs from "fs";

const squad2018 = JSON.parse(
  fs.readFileSync("public/squads/RMA-2018.json", "utf8")
);
const ratings = await resolveFotmobRatingsForSquad(
  { club: "RMA", season: 2018, slug: "RMA-2018" },
  squad2018.squad
);
console.log("FotMob RMA 2018 matches:", ratings.size);
for (const p of squad2018.squad.slice(0, 8)) {
  console.log(" ", p.name, ratings.get(p.playerId) ?? "—");
}

const sofifa = await fetchSofifaSquad("RMA", 2008);
console.log("SoFIFA RMA 2008 players:", sofifa.length);
