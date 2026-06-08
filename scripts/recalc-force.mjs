/**
 * Recompute force from cached raw ratings (FotMob / SoFIFA / TM) + calibration.
 * Does not hit external APIs — use fetch-ratings.mjs to refresh sources first.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "fetch-ratings.mjs");
const result = spawnSync(process.execPath, [script, "--skip-fetch"], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
