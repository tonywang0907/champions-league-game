import { TOURNAMENT } from "./constants";
import { makeRng } from "./rng";
import type {
  MatchGoal,
  MatchOutcome,
  MatchResult,
  Shootout,
  SimResult,
  SquadPlayer,
} from "./types";

// Approximate finishing position in a 36-team Swiss league phase, based on
// points from 8 matches. Mirrors real 2024/25 cut-offs: top 8 go straight to
// the round of 16, 9th to 24th drop into the knockout playoff, rest are out.
function leagueRankFromPoints(pts: number): number {
  const table: [number, number][] = [
    [22, 1],
    [20, 2],
    [18, 4],
    [17, 6],
    [16, 8],
    [15, 10],
    [14, 12],
    [13, 15],
    [11, 19],
    [9, 22],
    [8, 24],
    [6, 28],
    [4, 31],
    [2, 34],
  ];
  for (const [minPts, rank] of table) if (pts >= minPts) return rank;
  return 36;
}

// Build a goal timeline for one match: the team's scorers and the opponent's
// scorers, each with a minute, sorted chronologically.
function buildGoals(
  rng: () => number,
  players: SquadPlayer[],
  oppPlayers: SquadPlayer[],
  gf: number,
  ga: number
): MatchGoal[] {
  const goals: MatchGoal[] = [];
  for (const name of pickScorers(rng, players, gf)) {
    goals.push({ minute: 1 + Math.floor(rng() * 90), team: true, player: name });
  }
  const oppScorers = pickScorers(rng, oppPlayers, ga);
  for (let i = 0; i < ga; i++) {
    goals.push({
      minute: 1 + Math.floor(rng() * 90),
      team: false,
      player: oppScorers[i],
    });
  }
  return goals.sort((a, b) => a.minute - b.minute);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function poisson(rng: () => number, lambda: number): number {
  if (lambda <= 0) return 0;
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > L);
  return k - 1;
}

function goalLambda(attack: number, defense: number): number {
  const { baseLambda, slope, minLambda, maxLambda } = TOURNAMENT.model;
  return clamp(baseLambda + (attack - defense) * slope, minLambda, maxLambda);
}

function playMatch(
  rng: () => number,
  attack: number,
  defense: number,
  oppAttack: number,
  oppDefense: number
): { gf: number; ga: number; outcome: MatchOutcome } {
  const gf = poisson(rng, goalLambda(attack, oppDefense));
  const ga = poisson(rng, goalLambda(oppAttack, defense));
  const outcome: MatchOutcome = gf > ga ? "V" : gf < ga ? "D" : "E";
  return { gf, ga, outcome };
}

function penConversion(rating: number): number {
  return clamp(0.72 + (rating - 80) * 0.006, 0.55, 0.92);
}

function simulateShootout(
  rng: () => number,
  takers: SquadPlayer[],
  attack: number,
  oppOverall: number
): Shootout {
  const order = takers.length > 0 ? takers : [];
  const pTeam = penConversion(attack);
  const pOpp = penConversion(oppOverall);
  const kicks: Shootout["kicks"] = [];
  let teamScore = 0;
  let oppScore = 0;

  for (let i = 0; i < 5; i++) {
    const taker = order[i % Math.max(order.length, 1)];
    const scored = rng() < pTeam;
    if (scored) teamScore++;
    kicks.push({ taker: taker?.name ?? "Penalty taker", scored });
    if (rng() < pOpp) oppScore++;
  }

  let round = 5;
  while (teamScore === oppScore) {
    const taker = order[round % Math.max(order.length, 1)];
    const scored = rng() < pTeam;
    if (scored) teamScore++;
    kicks.push({ taker: taker?.name ?? "Penalty taker", scored });
    if (rng() < pOpp) oppScore++;
    round++;
  }

  return { teamScore, oppScore, kicks };
}

function pickScorers(
  rng: () => number,
  players: SquadPlayer[],
  count: number
): string[] {
  if (count <= 0 || players.length === 0) return [];
  const weights = players.map((p) => {
    const isGk = p.positions.includes("GOL");
    return isGk ? 0 : p.force;
  });
  const names: string[] = [];
  const w = [...weights];
  for (let i = 0; i < count; i++) {
    const total = w.reduce((a, b) => a + b, 0);
    if (total <= 0) break;
    let r = rng() * total;
    let idx = 0;
    while (idx < w.length - 1 && (r -= w[idx]) > 0) idx++;
    names.push(players[idx].name);
    w[idx] *= 0.45;
  }
  return names;
}

type OppMeta = {
  club: string;
  season: number;
  overall: number;
  players?: SquadPlayer[];
};

export function simulateTournament(
  attack: number,
  defense: number,
  overall: number,
  players: SquadPlayer[],
  seed: string,
  opponents: OppMeta[]
): SimResult {
  const rng = makeRng(`${seed}:ucl`);
  const campaign: MatchResult[] = [];
  const takers = [...players]
    .filter((p) => !p.positions.includes("GOL"))
    .sort((a, b) => b.force - a.force);

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let gf = 0;
  let ga = 0;
  let oppIdx = 0;

  const nextOpp = (fallbackOverall: number): OppMeta =>
    opponents[oppIdx++] ?? {
      club: "OPP",
      season: 2020,
      overall: fallbackOverall,
    };

  const tally = (outcome: MatchOutcome) => {
    if (outcome === "V") wins++;
    else if (outcome === "E") draws++;
    else losses++;
  };

  // League phase: eight single matches, three points for a win.
  let leaguePts = 0;
  TOURNAMENT.league.opponents.forEach((fallbackOverall, i) => {
    const oppMeta = nextOpp(fallbackOverall);
    const oppOverall = oppMeta.overall;
    const m = playMatch(rng, attack, defense, oppOverall, oppOverall - 4);
    gf += m.gf;
    ga += m.ga;
    tally(m.outcome);
    if (m.outcome === "V") leaguePts += 3;
    else if (m.outcome === "E") leaguePts += 1;

    campaign.push({
      phase: "LEAGUE",
      round: `Matchday ${i + 1}`,
      opp: `Matchday ${i + 1}`,
      oppOverall,
      gf: m.gf,
      ga: m.ga,
      outcome: m.outcome,
      advanced: m.outcome !== "D",
      oppClub: oppMeta.club,
      oppSeason: oppMeta.season,
      goals: buildGoals(rng, players, oppMeta.players ?? [], m.gf, m.ga),
    });
  });

  const leagueRank = leagueRankFromPoints(leaguePts);
  const top8 = leagueRank <= 8;
  const top24 = leagueRank <= 24;

  let eliminated = !top24;
  let exitRound: string | null = eliminated ? "League phase" : null;

  // Two-legged knockout rounds.
  for (const ko of TOURNAMENT.knockout) {
    if (eliminated) break;
    if (ko.playoffOnly && top8) continue;

    const oppMeta = nextOpp(ko.overall);
    const oppOverall = oppMeta.overall;

    const leg1 = playMatch(rng, attack, defense, oppOverall, oppOverall - 4);
    gf += leg1.gf;
    ga += leg1.ga;
    tally(leg1.outcome);
    campaign.push({
      phase: ko.key,
      round: `${ko.round} (1st leg)`,
      opp: ko.round,
      oppOverall,
      gf: leg1.gf,
      ga: leg1.ga,
      outcome: leg1.outcome,
      advanced: true,
      oppClub: oppMeta.club,
      oppSeason: oppMeta.season,
      goals: buildGoals(rng, players, oppMeta.players ?? [], leg1.gf, leg1.ga),
    });

    const leg2 = playMatch(rng, attack, defense, oppOverall, oppOverall - 4);
    gf += leg2.gf;
    ga += leg2.ga;
    tally(leg2.outcome);

    const aggFor = leg1.gf + leg2.gf;
    const aggAgainst = leg1.ga + leg2.ga;
    let advanced: boolean;
    let penalties = false;
    let shootout: Shootout | undefined;
    let note: string;

    if (aggFor > aggAgainst) {
      advanced = true;
      note = `Won ${aggFor}–${aggAgainst} on aggregate`;
    } else if (aggFor < aggAgainst) {
      advanced = false;
      note = `Lost ${aggFor}–${aggAgainst} on aggregate`;
    } else {
      penalties = true;
      shootout = simulateShootout(rng, takers, attack, oppOverall);
      advanced = shootout.teamScore > shootout.oppScore;
      note = `Level ${aggFor}–${aggAgainst}, ${
        advanced ? "won" : "lost"
      } on penalties`;
    }

    if (!advanced) {
      eliminated = true;
      exitRound = ko.round;
    }

    campaign.push({
      phase: ko.key,
      round: `${ko.round} (2nd leg)`,
      opp: ko.round,
      oppOverall,
      gf: leg2.gf,
      ga: leg2.ga,
      outcome: leg2.outcome,
      advanced,
      penalties,
      oppClub: oppMeta.club,
      oppSeason: oppMeta.season,
      goals: buildGoals(rng, players, oppMeta.players ?? [], leg2.gf, leg2.ga),
      shootout,
      note,
    });
  }

  // Final: a single match.
  if (!eliminated) {
    const fin = TOURNAMENT.final;
    const oppMeta = nextOpp(fin.overall);
    const finOverall = oppMeta.overall;
    const m = playMatch(rng, attack, defense, finOverall, finOverall - 4);
    gf += m.gf;
    ga += m.ga;
    tally(m.outcome);

    let advanced = m.outcome === "V";
    let penalties = false;
    let shootout: Shootout | undefined;
    if (m.outcome === "E") {
      penalties = true;
      shootout = simulateShootout(rng, takers, attack, finOverall);
      advanced = shootout.teamScore > shootout.oppScore;
    } else if (m.outcome === "D") {
      advanced = false;
    }

    if (!advanced) {
      eliminated = true;
      exitRound = "Final";
    }

    campaign.push({
      phase: "FINAL",
      round: fin.round,
      opp: fin.round,
      oppOverall: finOverall,
      gf: m.gf,
      ga: m.ga,
      outcome: m.outcome,
      advanced,
      penalties,
      oppClub: oppMeta.club,
      oppSeason: oppMeta.season,
      goals: buildGoals(rng, players, oppMeta.players ?? [], m.gf, m.ga),
      shootout,
    });
  }

  const champion = !eliminated;
  const games = wins + draws + losses;
  const perfect = champion && losses === 0;
  const cleanRun = champion && ga === 0;
  const dominant = champion && gf - ga >= TOURNAMENT.badge.dominantGD;

  let badge: string | null = null;
  if (perfect && draws === 0) badge = "Invincible";
  else if (dominant) badge = "Record Crusher";
  else if (cleanRun) badge = "The Wall";
  else if (perfect) badge = "Unbeaten";
  else if (champion) badge = "Champion";

  return {
    record: `${wins}-${draws}-${losses}`,
    champion,
    perfect,
    wins,
    draws,
    losses,
    gf,
    ga,
    games,
    campaign,
    badge,
    teamOvr: overall,
    exitRound,
    leagueRank,
    leaguePoints: leaguePts,
  };
}
