"use client";

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import Link from "next/link";
import { DraftRows } from "@/components/DraftRows";
import { GameSetup } from "@/components/GameSetup";
import { Pitch } from "@/components/Pitch";
import { StadiumSilhouette } from "@/components/Decorations";
import { PlayerList } from "@/components/PlayerList";
import { RollPanel } from "@/components/RollPanel";
import { SocialLinks } from "@/components/SocialLinks";
import { SimView } from "@/components/SimView";
import { useSlotSpin } from "@/hooks/useSlotSpin";
import { ERA_CONFIG, FORMATIONS, MODE_CONFIG } from "@/lib/constants";
import {
  canRerollClub,
  canRerollSeason,
  createGame,
  gameReducer,
  lineupComplete,
} from "@/lib/game-reducer";
import { makeRng, randomSeed, shuffle } from "@/lib/rng";
import {
  ensureSquad,
  filterIndexByEra,
  loadSquadIndex,
  sortSquadPlayers,
} from "@/lib/squads";
import { simulateTournament } from "@/lib/simulate";
import {
  canPlayerPlayPosition,
  computeSquadOverall,
  computeTeamRatings,
  getEligibleEmptySlots,
  getMovableSlots,
  getPlayerPickStatus,
} from "@/lib/team-stats";
import type {
  EraMode,
  FormationId,
  GameMode,
  SimResult,
  SquadIndexEntry,
  SquadPlayer,
} from "@/lib/types";

type RunPhase = "setup" | "drafting" | "simulating" | "done";

export function Game() {
  const [era] = useState<EraMode>("ucl");
  const [mode, setMode] = useState<GameMode>("classico");
  const [formation, setFormation] = useState<FormationId>("4-3-3");
  const [runPhase, setRunPhase] = useState<RunPhase>("setup");
  const [fullIndex, setFullIndex] = useState<SquadIndexEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [squad, setSquad] = useState<SquadPlayer[]>([]);
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [moveFrom, setMoveFrom] = useState<number | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<SquadPlayer | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);

  const [game, dispatch] = useReducer(
    gameReducer,
    undefined,
    () => createGame(randomSeed(), { formation: "4-3-3", mode: "classico" })
  );

  const index = useMemo(
    () => filterIndexByEra(fullIndex, era),
    [fullIndex, era]
  );

  const clubNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const e of index) {
      if (!map[e.club]) map[e.club] = e.name;
    }
    return map;
  }, [index]);

  const setupSlots = useMemo(() => FORMATIONS[formation], [formation]);
  const setupFilled = useMemo(
    () => setupSlots.map(() => null),
    [setupSlots]
  );

  useEffect(() => {
    loadSquadIndex()
      .then(setFullIndex)
      .finally(() => setLoading(false));
  }, []);

  const handleStartDraft = useCallback(() => {
    if (index.length === 0) return;
    dispatch({
      type: "restart",
      seed: randomSeed(),
      opts: { formation, mode },
    });
    setRunPhase("drafting");
    setSelectedPlayer(null);
    setSelectedSlot(null);
    setMoveFrom(null);
    setSquad([]);
  }, [formation, mode, index.length]);

  const clubMeta = game.current
    ? index.find((e) => e.club === game.current!.club)
    : null;

  useEffect(() => {
    if (!game.current || index.length === 0) {
      setSquad([]);
      return;
    }
    ensureSquad(index, game.current.club, game.current.season)
      .then(setSquad)
      .catch(console.error);
  }, [game.current, index]);

  const slot = useSlotSpin(game.current, index);
  const hasDraw = game.current !== null && !slot.spinning;

  useEffect(() => {
    if (hasDraw) return;
    setSelectedPlayer(null);
    setSelectedSlot(null);
  }, [hasDraw]);

  const playerRows = useMemo(() => {
    if (!hasDraw) return [];
    return sortSquadPlayers(squad).map((player) => ({
      player,
      status: getPlayerPickStatus(
        player,
        game.draft.slots,
        game.draft.filled,
        game.draft.usedPlayerIds,
        selectedSlot
      ),
    }));
  }, [hasDraw, game.draft, squad, selectedSlot]);

  const placementSlots = useMemo(() => {
    if (!selectedPlayer) return [];
    return getEligibleEmptySlots(
      selectedPlayer,
      game.draft.slots,
      game.draft.filled
    );
  }, [selectedPlayer, game.draft]);

  const movableTargets = useMemo(() => {
    if (moveFrom === null) return [];
    return getMovableSlots(
      game.draft.slots,
      game.draft.filled,
      moveFrom
    );
  }, [game.draft, moveFrom]);

  const placePlayer = useCallback(
    (player: SquadPlayer, slot: number) => {
      if (!game.current) return;
      dispatch({ type: "choose", player, slot });
      setSelectedPlayer(null);
      setSelectedSlot(null);
      setMoveFrom(null);
    },
    [game.current]
  );

  const handleRoll = useCallback(() => {
    if (index.length === 0 || game.current || lineupComplete(game)) return;
    setSelectedPlayer(null);
    setSelectedSlot(null);
    dispatch({ type: "roll", dataset: index });
  }, [index, game]);

  const handleReroll = useCallback(
    (axis: "club" | "season") => {
      if (!game.current || game.draft.rerollsLeft <= 0) return;
      setSelectedPlayer(null);
      setSelectedSlot(null);
      dispatch({ type: "reroll", axis, dataset: index });
    },
    [game, index]
  );

  const handlePlayerSelect = useCallback(
    (player: SquadPlayer) => {
      if (!game.current) return;

      const status = getPlayerPickStatus(
        player,
        game.draft.slots,
        game.draft.filled,
        game.draft.usedPlayerIds,
        selectedSlot
      );
      if (status !== "available") return;

      if (
        selectedSlot !== null &&
        !game.draft.filled[selectedSlot] &&
        canPlayerPlayPosition(player, game.draft.slots[selectedSlot].pos)
      ) {
        placePlayer(player, selectedSlot);
        return;
      }

      setSelectedPlayer((prev) =>
        prev?.playerId === player.playerId ? null : player
      );
      setMoveFrom(null);
    },
    [game.current, game.draft, selectedSlot, placePlayer]
  );

  const handleSlotClick = useCallback(
    (idx: number) => {
      const filled = game.draft.filled[idx];
      const canDraft = game.current !== null;

      if (moveFrom !== null) {
        if (idx === moveFrom) {
          setMoveFrom(null);
          return;
        }
        if (movableTargets.includes(idx)) {
          dispatch({ type: "move", from: moveFrom, to: idx });
          setMoveFrom(null);
          return;
        }
        if (filled) {
          setMoveFrom(idx);
          return;
        }
        setMoveFrom(null);
        return;
      }

      if (canDraft && selectedPlayer && !filled) {
        if (canPlayerPlayPosition(selectedPlayer, game.draft.slots[idx].pos)) {
          placePlayer(selectedPlayer, idx);
        }
        return;
      }

      if (filled) {
        setMoveFrom((prev) => (prev === idx ? null : idx));
        setSelectedPlayer(null);
        setSelectedSlot(null);
        return;
      }

      if (!canDraft) return;

      setSelectedSlot((prev) => (prev === idx ? null : idx));
      setSelectedPlayer(null);
      setMoveFrom(null);
    },
    [game.current, game.draft, moveFrom, movableTargets, selectedPlayer, placePlayer]
  );

  const handleSimulate = useCallback(async () => {
    setRunPhase("simulating");
    const players = game.draft.filled.filter(
      (p): p is SquadPlayer => p !== null
    );
    const ratings = computeTeamRatings(game.draft.slots, game.draft.filled);
    // Exclude your own club entirely (any season), then pick one entry per
    // distinct club so you never face the same club twice — not in the league
    // phase, not across knockout rounds, and never two different-year versions
    // of the same club (e.g. Arsenal 2016 and Arsenal 2017).
    const ownClub = game.current?.club ?? "";
    const rng = makeRng(`${game.seed}:opponents`);
    const seenClubs = new Set<string>([ownClub]);
    const pool: typeof index = [];
    for (const e of shuffle(rng, index)) {
      if (seenClubs.has(e.club)) continue;
      seenClubs.add(e.club);
      pool.push(e);
    }
    const picked = pool.slice(0, 16);
    const opponents = await Promise.all(
      picked.map(async (e) => {
        const squad = await ensureSquad(index, e.club, e.season);
        return {
          club: e.club,
          season: e.season,
          overall: computeSquadOverall(squad),
          players: squad,
        };
      })
    );

    const result = simulateTournament(
      ratings.attack,
      ratings.defense,
      ratings.overall,
      players,
      game.seed,
      opponents
    );
    // Let the run-up animation play before revealing the result.
    const startedAt = performance.now();
    const MIN_ANIM_MS = 2200;
    const elapsed = performance.now() - startedAt;
    await new Promise((r) => setTimeout(r, Math.max(0, MIN_ANIM_MS - elapsed)));
    setSimResult(result);
    setRunPhase("done");
  }, [game, index]);

  const handlePlayAgain = useCallback(() => {
    setSimResult(null);
    setSelectedPlayer(null);
    setSelectedSlot(null);
    setMoveFrom(null);
    setRunPhase("setup");
    dispatch({ type: "restart", seed: randomSeed(), opts: { formation, mode } });
  }, [formation, mode]);

  if (loading) {
    return (
      <p className="label" style={{ padding: 32, textAlign: "center" }}>
        Loading squads…
      </p>
    );
  }

  if (fullIndex.length === 0) {
    return (
      <p style={{ padding: 32, color: "var(--danger)", fontWeight: 700 }}>
        Failed to load squad data.
      </p>
    );
  }

  if (runPhase === "simulating") {
    return <SimulatingOverlay />;
  }

  if (runPhase === "done" && simResult) {
    return (
      <SimView
        result={simResult}
        clubNames={clubNames}
        eraLabel={ERA_CONFIG[era].label}
        onPlayAgain={handlePlayAgain}
      />
    );
  }

  const isSetup = runPhase === "setup";
  const filledCount = isSetup
    ? 0
    : game.draft.filled.filter(Boolean).length;
  const rerollClubOk = canRerollClub(index, game.current);
  const rerollSeasonOk = canRerollSeason(index, game.current);

  const pitchSlots = isSetup ? setupSlots : game.draft.slots;
  const pitchFilled = isSetup ? setupFilled : game.draft.filled;

  const heldPlayer = moveFrom !== null ? game.draft.filled[moveFrom] : null;
  const hint = isSetup
    ? "Set your options, then start the draft"
    : selectedPlayer
    ? `Tap a highlighted slot to place ${selectedPlayer.name}`
    : selectedSlot !== null
      ? `Pick a player for ${game.draft.slots[selectedSlot]?.label}`
      : moveFrom !== null
        ? heldPlayer
          ? `Moving ${heldPlayer.name} — tap a green slot to drop, or tap them again to cancel`
          : "Tap a green slot to move or swap"
        : lineupComplete(game)
          ? "Tap any player on the pitch to move them"
          : slot.spinning
            ? "Drawing club and season…"
            : hasDraw
              ? "Pick a player, then tap a highlighted slot"
              : filledCount > 0
              ? "Roll for your next pick"
              : "Roll to start";

  const progressPct = Math.round((filledCount / 11) * 100);

  return (
    <div className="draft-shell">
      <div className="draft-frame">
      <header className="draft-header">
        <Link href="/" className="draft-logo">
          UCL Draft
        </Link>
        <div className="lineup-progress">
          <div className="lineup-bar">
            <div
              className="lineup-bar-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="lineup-count">
            <strong className="num">{filledCount}</strong>/11
            {lineupComplete(game) && (
              <span style={{ color: "var(--win)", marginLeft: 6 }}>✓</span>
            )}
          </span>
        </div>
        <div className="draft-header-right">
          <span className="draft-meta">{ERA_CONFIG[era].label}</span>
          <span className="draft-meta-sep">·</span>
          <span className="draft-meta">{formation}</span>
          <span className="draft-meta-sep">·</span>
          <span className="draft-meta">{MODE_CONFIG[mode].label}</span>
          <SocialLinks compact />
        </div>
      </header>

      <div className="draft-stage">
        {/* Left: the pitch, always visible — even during setup */}
        <section className="draft-pitch-col">
          <StadiumSilhouette className="pitch-stadium" />
          <Pitch
            formation={formation}
            slots={pitchSlots}
            filled={pitchFilled}
            draftActive={!isSetup && hasDraw}
            selectedSlot={!isSetup && hasDraw ? selectedSlot : null}
            placementSlots={!isSetup && hasDraw ? placementSlots : []}
            movableFrom={isSetup ? null : moveFrom}
            movableTargets={isSetup ? [] : movableTargets}
            onSlotClick={isSetup ? () => {} : handleSlotClick}
          />
        </section>

        {/* Right: setup options before start, then the draft flow */}
        <section className="draft-pick-col">
          {isSetup ? (
            <GameSetup
              mode={mode}
              formation={formation}
              onModeChange={setMode}
              onFormationChange={setFormation}
              onStart={handleStartDraft}
            />
          ) : (
            <>
              {/* Draw banner */}
              {!lineupComplete(game) && (
                <div className="draw-banner">
                  <RollPanel
                    current={game.current}
                    index={index}
                    spinning={slot.spinning}
                    showDrawUI={slot.showDrawUI}
                    clubCode={slot.clubCode || game.current?.club || ""}
                    clubLabel={slot.clubLabel}
                    seasonLabel={slot.seasonLabel}
                    rerollsLeft={game.draft.rerollsLeft}
                    canRerollClub={rerollClubOk}
                    canRerollSeason={rerollSeasonOk}
                    picksMade={filledCount}
                    onRoll={handleRoll}
                    onRerollClub={() => handleReroll("club")}
                    onRerollSeason={() => handleReroll("season")}
                  />
                </div>
              )}

              {/* Big search bar — Poeltl-style */}
              {hasDraw && !lineupComplete(game) && (
                <PlayerList
                  rows={playerRows}
                  hideStats={mode === "almanaque"}
                  clubCode={game.current?.club ?? ""}
                  clubName={clubMeta?.name ?? game.current?.club ?? ""}
                  season={game.current?.season ?? 0}
                  hasDraw={hasDraw}
                  picksMade={filledCount}
                  selectedPlayerId={selectedPlayer?.playerId ?? null}
                  onSelect={handlePlayerSelect}
                />
              )}

              {/* Stack of drafted players as Poeltl tile-rows */}
              <DraftRows
                slots={pitchSlots}
                filled={pitchFilled}
                clubNames={clubNames}
                hideStats={mode === "almanaque"}
                onRowClick={handleSlotClick}
                activeSlot={moveFrom}
              />

              {/* Actions */}
              <div className="draft-actions">
                {lineupComplete(game) ? (
                  <button
                    type="button"
                    onClick={handleSimulate}
                    className="btn btn-primary draft-action-main"
                  >
                    Run tournament →
                  </button>
                ) : (
                  <p className="draft-hint">{hint}</p>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      </div>

      {!isSetup && (
        <button
          type="button"
          onClick={handleSimulate}
          className="btn btn-secondary sim-shortcut"
          title="Jump to the results screen"
        >
          Simulate now
        </button>
      )}
    </div>
  );
}

const SIM_STEPS = [
  "Kicking off…",
  "League phase",
  "Knockout playoff",
  "Round of 16",
  "Quarter-final",
  "Semi-final",
  "The final…",
];

function SimulatingOverlay() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setStep((s) => Math.min(s + 1, SIM_STEPS.length - 1));
    }, 300);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="sim-loading">
      <div className="sim-loading-inner">
        <div className="sim-loading-ball" aria-hidden>
          <svg viewBox="0 0 48 48" width="72" height="72">
            <circle cx="24" cy="24" r="22" fill="var(--md-surface)" stroke="var(--md-on-surface)" strokeWidth="2.5" />
            <path
              d="M24 9l5 3.6-1.9 5.9h-6.2L19 12.6 24 9z M11 22l5.6-.2 2 5.9-4.7 3.6L9.6 27 11 22z M37 22l1.4 5-4.3 4.3-4.7-3.6 2-5.9L37 22z M17 35l4.2-3 4.6 3-1.7 5.6h-5.4L17 35z"
              fill="var(--md-on-surface)"
            />
          </svg>
        </div>
        <p className="sim-loading-title">Simulating</p>
        <div className="sim-loading-steps">
          {SIM_STEPS.map((label, i) => (
            <span
              key={label}
              className={[
                "sim-loading-step",
                i < step ? "is-done" : "",
                i === step ? "is-active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {label}
            </span>
          ))}
        </div>
        <div className="sim-loading-bar">
          <div
            className="sim-loading-bar-fill"
            style={{ width: `${((step + 1) / SIM_STEPS.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
