/**
 * Map raw ratings from FotMob / SoFIFA / TM onto a shared force scale (62–99),
 * then calibrate within each squad so cross-source output stays consistent.
 */

import { CLUBS } from "./team-map.mjs";

export const MIN_FORCE = 62;
export const MAX_FORCE = 99;
export const LEGEND_FORCE = 91;

export const FOTMOB_START = 2010;
export const SOFIFA_START = 2007;
export const MIN_SEASON = 1993;

const TIER_BANDS = {
  1: [96, 93, 90, 87, 85, 83, 81, 79, 77, 75, 73, 71, 70, 69, 68, 67, 66, 65],
  2: [90, 87, 84, 81, 79, 77, 75, 73, 71, 70, 69, 68, 67, 66, 65, 64, 63, 62],
  3: [84, 81, 78, 75, 73, 71, 69, 68, 67, 66, 65, 64, 63, 62, 62, 62, 62, 62],
};

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function lerp(x, points) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

/** Source-specific raw values → preliminary force before squad calibration. */
export function rawToPreliminaryForce(raw, source) {
  if (raw == null || !Number.isFinite(raw)) return null;

  if (source === "fotmob") {
    return Math.round(
      lerp(raw, [
        [6.0, 64],
        [6.5, 71],
        [7.0, 78],
        [7.3, 83],
        [7.6, 88],
        [8.0, 92],
        [8.5, 96],
        [9.0, 99],
      ])
    );
  }

  // FIFA game overalls and SoFIFA share the same 0–99 EA scale → same curve.
  if (source === "sofifa" || source === "fifa") {
    return Math.round(
      lerp(raw, [
        [60, 62],
        [65, 67],
        [70, 72],
        [75, 78],
        [80, 83],
        [85, 88],
        [90, 92],
        [95, 96],
        [99, 99],
      ])
    );
  }

  // "estimate" (position/era/rank) and legacy "tm" inputs are already on the
  // force scale — pass through, clamped.
  if (source === "estimate" || source === "tm" || source === "tm-fallback") {
    return clamp(Math.round(raw), MIN_FORCE, MAX_FORCE);
  }

  return null;
}

export function pickRatingSource(season) {
  if (season >= FOTMOB_START) return "fotmob";
  if (season >= SOFIFA_START) return "sofifa";
  return "tm";
}

export function tierForClub(club) {
  return CLUBS[club]?.tier ?? 3;
}

/**
 * Blend rank-based squad bands with preliminary force so sources agree on spread.
 * Band weight is higher → more consistent across FotMob vs SoFIFA.
 */
export function calibrateSquadForces(squad, club, { bandWeight = 0.65 } = {}) {
  const tier = tierForClub(club);
  const bands = TIER_BANDS[tier] ?? TIER_BANDS[3];

  const rated = squad
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => p._preliminaryForce != null);

  if (!rated.length) return squad;

  const sorted = [...rated].sort(
    (a, b) => b.p._preliminaryForce - a.p._preliminaryForce
  );

  const out = squad.map((p) => ({ ...p }));

  sorted.forEach(({ p, idx }, rank) => {
    const bandForce = bands[Math.min(rank, bands.length - 1)];
    const prelim = p._preliminaryForce;
    const blended = Math.round(
      bandWeight * bandForce + (1 - bandWeight) * prelim
    );
    const target = out[idx];
    target.force = clamp(blended, MIN_FORCE, MAX_FORCE);
    target.legend = target.force >= LEGEND_FORCE;
    if (p.ratingSource) target.ratingSource = p.ratingSource;
    if (p.rawRating != null) target.rawRating = p.rawRating;
    delete target._preliminaryForce;
  });

  return out;
}

/** Nudge 2009↔2010 transition squads for the same club toward each other. */
export function harmonizeEraBoundary(squadsBySlug) {
  const byClub = new Map();
  for (const [slug, squad] of squadsBySlug) {
    const [club, seasonStr] = slug.split("-");
    const season = Number(seasonStr);
    if (!byClub.has(club)) byClub.set(club, []);
    byClub.get(club).push({ season, squad, slug });
  }

  for (const entries of byClub.values()) {
    const y2009 = entries.find((e) => e.season === 2009);
    const y2010 = entries.find((e) => e.season === 2010);
    if (!y2009 || !y2010) continue;

    const avg = (squad) => {
      const vals = squad
        .map((p) => p.force)
        .filter((n) => Number.isFinite(n))
        .sort((a, b) => b - a)
        .slice(0, 11);
      return vals.length
        ? vals.reduce((a, b) => a + b, 0) / vals.length
        : null;
    };

    const a09 = avg(y2009.squad);
    const a10 = avg(y2010.squad);
    if (a09 == null || a10 == null) continue;

    const delta = (a09 - a10) * 0.25;
    if (Math.abs(delta) < 0.5) continue;

    for (const p of y2010.squad) {
      if (p.force != null) {
        p.force = clamp(Math.round(p.force + delta), MIN_FORCE, MAX_FORCE);
        p.legend = p.force >= LEGEND_FORCE;
      }
    }
  }
}

export const UNRATED_FORCE = MIN_FORCE;

export function applyPlayerRating(player, raw, source) {
  // "unrated": no FIFA/FotMob match and no market value allowed. Park at the
  // floor with a clear tag, and DON'T set _preliminaryForce so the squad
  // calibration skips it (a placeholder shouldn't be inflated into tier bands).
  if (source === "unrated") {
    const { _preliminaryForce, ...rest } = player;
    return {
      ...rest,
      force: UNRATED_FORCE,
      legend: false,
      ratingSource: "unrated",
      rawRating: null,
    };
  }

  const prelim = rawToPreliminaryForce(raw, source);
  return {
    ...player,
    rawRating: raw,
    ratingSource: source,
    _preliminaryForce: prelim,
  };
}
