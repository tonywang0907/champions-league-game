/** Fuzzy player-name matching across data sources. */

export function normalizeName(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function nameTokens(name) {
  return normalizeName(name).split(" ").filter(Boolean);
}

export function nameSimilarity(a, b) {
  const tokensA = nameTokens(a);
  const tokensB = nameTokens(b);
  if (!tokensA.length || !tokensB.length) return 0;

  const ta = new Set(tokensA);
  const tb = new Set(tokensB);

  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;

  const lastA = tokensA[tokensA.length - 1];
  const lastB = tokensB[tokensB.length - 1];
  const lastMatch = lastA && lastB && lastA === lastB ? 0.25 : 0;

  let score = inter / Math.max(ta.size, tb.size) + lastMatch;

  // "Nacho" ↔ "Nacho Fernández", "Isco" ↔ "Isco Arrobo"
  const short = tokensA.length === 1 ? tokensA : tokensB.length === 1 ? tokensB : null;
  const long = short === tokensA ? tokensB : short === tokensB ? tokensA : null;
  if (short?.length === 1 && long?.length > 1) {
    const token = short[0];
    if (token.length >= 4 && (long[0] === token || long.includes(token))) {
      score = Math.max(score, 0.78);
    }
  }

  return score;
}

export function bestNameMatch(target, candidates, minScore = 0.55) {
  let best = null;
  let bestScore = 0;
  for (const c of candidates) {
    const score = nameSimilarity(target, c.name ?? c);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  if (bestScore < minScore) return null;
  return { item: best, score: bestScore };
}

export function parseRatingValue(raw) {
  if (raw == null) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const n = Number(raw.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  if (typeof raw === "object") {
    if (raw.rating != null) return parseRatingValue(raw.rating);
    if (raw.num != null) return parseRatingValue(raw.num);
    if (raw.value != null) return parseRatingValue(raw.value);
  }
  return null;
}
