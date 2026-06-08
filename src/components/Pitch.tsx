"use client";

import { useEffect, useRef, useState } from "react";
import { ClubFlag } from "@/components/ClubFlag";
import { PitchMarkings } from "@/components/PitchMarkings";
import { PITCH_COORDS } from "@/lib/pitch-layout";
import type { FormationId, FormationSlot, SquadPlayer } from "@/lib/types";

interface PitchProps {
  formation: FormationId;
  slots: FormationSlot[];
  filled: (SquadPlayer | null)[];
  draftActive: boolean;
  selectedSlot: number | null;
  placementSlots: number[];
  movableFrom: number | null;
  movableTargets: number[];
  onSlotClick: (index: number) => void;
}

export function Pitch({
  formation,
  slots,
  filled,
  draftActive,
  selectedSlot,
  placementSlots,
  movableFrom,
  movableTargets,
  onSlotClick,
}: PitchProps) {
  const coords = PITCH_COORDS[formation];

  // Flash a slot lime-green the moment a player lands in it (Poeltl "correct" reveal).
  const [justPlaced, setJustPlaced] = useState<number | null>(null);
  const prevFilled = useRef<(string | null)[]>([]);

  useEffect(() => {
    const prev = prevFilled.current;
    let landed: number | null = null;
    filled.forEach((p, i) => {
      const id = p?.playerId ?? null;
      // empty -> filled, or a different player took the slot
      if (id && id !== prev[i]) landed = i;
    });
    prevFilled.current = filled.map((p) => p?.playerId ?? null);
    if (landed === null) return;
    setJustPlaced(landed);
    const t = setTimeout(() => setJustPlaced(null), 650);
    return () => clearTimeout(t);
  }, [filled]);

  return (
    <div className="pitch-outer">
      <div className="pitch-wrap">
        <div className="pitch-field">
          <PitchMarkings />

          {slots.map((slot, i) => {
            const player = filled[i];
            const pos = coords[i] ?? { x: 50, y: 50 };
            const isEmpty = !player;
            const isPickable =
              draftActive && isEmpty && placementSlots.includes(i);
            const isSelected = draftActive && selectedSlot === i;
            const isMoveTarget = movableTargets.includes(i);
            const isMoveFrom = movableFrom === i;
            const classes = [
              "marker",
              isEmpty ? "empty" : "filled",
              isPickable ? "pickable" : "",
              isSelected || isMoveFrom ? "selected-slot" : "",
              isMoveTarget ? "move-target" : "",
              justPlaced === i ? "just-placed" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={i}
                type="button"
                className={classes}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                onClick={() => onSlotClick(i)}
                title={
                  player
                    ? `${player.name}, tap to move`
                    : draftActive
                      ? `${slot.label}, empty`
                      : `${slot.label}, roll to draft`
                }
              >
                <span
                  className={[
                    "marker-badge",
                    player ? "is-filled" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {player ? (
                    <span className="marker-flag-wrap">
                      <ClubFlag club={player.club} size="sm" />
                    </span>
                  ) : (
                    <span className="marker-pos">{slot.label}</span>
                  )}
                </span>
                {player && (
                  <span className="marker-name">{shortName(player.name)}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function shortName(name: string): string {
  const parts = name.split(" ");
  if (parts.length === 1) return name.slice(0, 9);
  return parts[parts.length - 1].slice(0, 9);
}
