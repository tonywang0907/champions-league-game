"use client";

import { useEffect, useRef, useState } from "react";
import { ClubFlag } from "@/components/ClubFlag";
import { formatPlayerPositions } from "@/lib/positions";
import type { FormationSlot, SquadPlayer } from "@/lib/types";

interface DraftRowsProps {
  slots: FormationSlot[];
  filled: (SquadPlayer | null)[];
  clubNames: Record<string, string>;
  hideStats: boolean;
  onRowClick?: (slotIndex: number) => void;
  activeSlot?: number | null;
}

/**
 * Poeltl-style stack of drafted players. Each pick is a horizontal row of
 * tiles (POS · PLAYER · CLUB · SEASON · RATING). Newest pick sits on top and
 * flashes lime-green as it lands.
 */
export function DraftRows({
  slots,
  filled,
  clubNames,
  hideStats,
  onRowClick,
  activeSlot,
}: DraftRowsProps) {
  // Drafted entries paired with their slot, newest first (by placement order
  // we approximate with slot fill — we track arrival via a ref below).
  const order = useRef<number[]>([]);
  const [, force] = useState(0);

  useEffect(() => {
    // Append any newly-filled slots to the arrival order; drop emptied ones.
    const present = new Set<number>();
    filled.forEach((p, i) => {
      if (p) present.add(i);
    });
    // remove gone
    order.current = order.current.filter((i) => present.has(i));
    // add new (preserve first-seen order)
    filled.forEach((p, i) => {
      if (p && !order.current.includes(i)) order.current.push(i);
    });
    force((n) => n + 1);
  }, [filled]);

  const [flash, setFlash] = useState<number | null>(null);
  const prevIds = useRef<(string | null)[]>([]);
  useEffect(() => {
    const prev = prevIds.current;
    let landed: number | null = null;
    filled.forEach((p, i) => {
      const id = p?.playerId ?? null;
      if (id && id !== prev[i]) landed = i;
    });
    prevIds.current = filled.map((p) => p?.playerId ?? null);
    if (landed === null) return;
    setFlash(landed);
    const t = setTimeout(() => setFlash(null), 650);
    return () => clearTimeout(t);
  }, [filled]);

  const rows = [...order.current].reverse();
  const total = slots.length;
  const done = filled.filter(Boolean).length;

  return (
    <div className="draft-rows">
      <div className="draft-rows-head" aria-hidden>
        <span className="drow-h drow-h-pos">Pos</span>
        <span className="drow-h drow-h-name">Player</span>
        <span className="drow-h drow-h-club">Club</span>
        <span className="drow-h drow-h-season">Season</span>
        <span className="drow-h drow-h-ovr">{hideStats ? "" : "OVR"}</span>
      </div>

      <div className="draft-rows-body">
        {rows.length === 0 && (
          <div className="draft-rows-empty">
            <p className="drow-empty-title">No picks yet</p>
            <p className="drow-empty-sub">
              Search a player above to add your first pick.
            </p>
          </div>
        )}

        {rows.map((slotIdx) => {
          const player = filled[slotIdx]!;
          const slot = slots[slotIdx];
          const clubLabel =
            clubNames[player.club]?.toUpperCase() ?? player.club.toUpperCase();
          return (
            <button
              key={slotIdx}
              type="button"
              className={[
                "drow",
                flash === slotIdx ? "is-new" : "",
                activeSlot === slotIdx ? "is-active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onRowClick?.(slotIdx)}
              title={`${player.name} — tap to move`}
            >
              <span className="drow-cell drow-pos" title={slot.label}>
                {slot.label}
              </span>
              <span className="drow-cell drow-name">
                <span className="drow-name-text">{player.name}</span>
                {player.legend && <span className="drow-star">★</span>}
                <span className="drow-name-sub">
                  {formatPlayerPositions(player.positions)}
                </span>
              </span>
              <span className="drow-cell drow-club">
                <ClubFlag club={player.club} size="sm" />
                <span className="drow-club-code">{clubLabel}</span>
              </span>
              <span className="drow-cell drow-season num">{player.season}</span>
              <span className="drow-cell drow-ovr num">
                {hideStats ? "—" : player.force}
              </span>
            </button>
          );
        })}

        {/* Remaining empty slots shown as faded placeholder rows, Poeltl-style */}
        {Array.from({ length: total - done }).map((_, k) => (
          <div className="drow drow-blank" key={`blank-${k}`} aria-hidden>
            <span className="drow-cell drow-pos" />
            <span className="drow-cell drow-name" />
            <span className="drow-cell drow-club" />
            <span className="drow-cell drow-season" />
            <span className="drow-cell drow-ovr" />
          </div>
        ))}
      </div>
    </div>
  );
}
