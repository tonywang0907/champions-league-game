/** Position + season cohort ratings from Transfermarkt market value (€m). */

export const CATEGORIES = ["GOL", "DEF", "MID", "ATT"];

const LINE_POS = {
  GOL: "GOL",
  LD: "DEF",
  ZAG: "DEF",
  LE: "DEF",
  MD: "MID",
  ME: "MID",
  MEI: "MID",
  VOL: "MID",
  MC: "MID",
  PD: "ATT",
  CA: "ATT",
  PE: "ATT",
};

const MIN_FORCE = 62;
const MAX_FORCE = 99;
// Ceiling for ratings ESTIMATED from market value. A guess from transfer value
// must never reach the elite tier — that's reserved for real FIFA/FotMob
// ratings. Without this, a hyped youngster (high MV, low actual skill) lands at
// 99. Real stars keep their 86-99 because those come from a real source.
const ESTIMATE_MAX_FORCE = 85;

export function positionCategory(gamePos) {
  return LINE_POS[gamePos] ?? "MID";
}

export function parseMarketValueEuroM(raw) {
  if (!raw || raw === "-" || raw === "?" || !/[\d]/.test(raw)) return null;
  const t = raw.replace(/\s/g, "").toLowerCase();
  let val = 0;
  if (t.includes("bn")) {
    val = parseFloat(t) * 1000;
  } else if (t.includes("m")) {
    val = parseFloat(t.replace(/[^\d.]/g, ""));
  } else if (t.includes("k")) {
    val = parseFloat(t.replace(/[^\d.]/g, "")) / 1000;
  } else {
    val = parseFloat(t.replace(/[^\d.]/g, "")) || 0;
  }
  return Number.isFinite(val) && val > 0 ? val : null;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function percentileInSorted(sorted, value) {
  if (!sorted.length) return 0.5;
  if (sorted.length === 1) return 0.5;
  let below = 0;
  let equal = 0;
  for (const v of sorted) {
    if (v < value) below++;
    else if (v === value) equal++;
  }
  const midRank = below + (equal > 0 ? (equal - 1) / 2 : 0);
  return midRank / (sorted.length - 1);
}

export function forceFromPercentile(p) {
  return clamp(Math.round(MIN_FORCE + p * (MAX_FORCE - MIN_FORCE)), MIN_FORCE, MAX_FORCE);
}

function missingValueForce(season, category) {
  const era = clamp((season - 1993) / (2026 - 1993), 0, 1);
  const floors = { GOL: 66, DEF: 68, MID: 69, ATT: 70 };
  return clamp(Math.round(floors[category] + era * 12), MIN_FORCE, 84);
}

function poolSeasonCategory(curves, season, category, radius) {
  const pooled = [];
  for (let y = season - radius; y <= season + radius; y++) {
    const vals = curves.get(`${y}:${category}`);
    if (vals?.length) pooled.push(...vals);
  }
  if (!pooled.length) return null;
  pooled.sort((a, b) => a - b);
  return pooled;
}

function resolveCohort(curves, season, category) {
  const exact = curves.get(`${season}:${category}`);
  if (exact && exact.length >= 5) return exact;

  const nearby = poolSeasonCategory(curves, season, category, 2);
  if (nearby && nearby.length >= 5) return nearby;

  const wide = poolSeasonCategory(curves, season, category, 5);
  if (wide && wide.length >= 3) return wide;

  const seasonAll = curves.get(`${season}:ALL`);
  if (seasonAll?.length >= 5) return seasonAll;

  return exact ?? nearby ?? wide ?? seasonAll ?? null;
}

/**
 * @param {{ season: number, category: string, valueEuroM: number | null }[]} records
 */
export function buildCohortCurves(records) {
  const buckets = new Map();

  for (const { season, category, valueEuroM } of records) {
    if (valueEuroM == null) continue;
    for (const key of [`${season}:${category}`, `${season}:ALL`]) {
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(valueEuroM);
    }
  }

  const curves = new Map();
  for (const [key, vals] of buckets) {
    vals.sort((a, b) => a - b);
    curves.set(key, vals);
  }
  return curves;
}

export function marketValueToForce(raw, season, category, curves) {
  const valueEuroM = parseMarketValueEuroM(raw);
  let force;
  if (!curves) {
    force =
      valueEuroM == null
        ? missingValueForce(season, category)
        : forceFromPercentile(
            Math.min(1, Math.log10(valueEuroM + 1) / Math.log10(200))
          );
  } else {
    const cohort = resolveCohort(curves, season, category);
    if (valueEuroM == null) {
      force = cohort?.length
        ? forceFromPercentile(0.2)
        : missingValueForce(season, category);
    } else if (!cohort?.length) {
      force = forceFromPercentile(Math.min(1, Math.log10(valueEuroM + 1) / 3));
    } else {
      force = forceFromPercentile(percentileInSorted(cohort, valueEuroM));
    }
  }
  // An estimate is a guess — never let it reach the elite tier.
  return Math.min(force, ESTIMATE_MAX_FORCE);
}

export function playerForceFields({ marketValue, season, positions }, curves) {
  const pos = positions?.[0] ?? "MEI";
  const category = positionCategory(pos);
  const force = marketValueToForce(marketValue, season, category, curves);
  // Estimated ratings can never confer legend status — only real-source
  // (FIFA/FotMob) ratings do, and those are assigned elsewhere.
  return { category, force, legend: false };
}
