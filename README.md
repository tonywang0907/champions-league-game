# UCL Draft

A [7a0](https://7a0.com.br/)-style Champions League draft game. Roll a club and UCL season, draft 11 players from that squad, and simulate a full Champions League run — league phase, knockouts, and the final. Win every round to lift the trophy.

## Develop

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4
- Static squad JSON in `public/squads/`

## Data

- `public/squads/index.json` — valid club + season pairs
- `public/squads/{CLUB-SEASON}.json` — player pools with `force` ratings
- `node scripts/generate-squads.mjs` — scaffold missing squads from templates
- `npm run squads:ratings` — FotMob (2010+) / SoFIFA (2007–09) / TM fallback, with cross-source calibration
- `npm run squads:recalc` — re-apply calibration from cached `rawRating` (no API calls)

## Rename folder

The repo package is `ucl-7-0`. To rename the folder on disk (when the IDE is closed):

```powershell
Rename-Item "Desktop\0-82" "ucl-7-0"
```

Unofficial fan project — not affiliated with UEFA.
