"use client";

import { ClubFlag } from "@/components/ClubFlag";
import { computeTeamRatings } from "@/lib/team-stats";
import type { FormationSlot, SquadPlayer } from "@/lib/types";

interface LineupPanelProps {
  slots: FormationSlot[];
  filled: (SquadPlayer | null)[];
  hideStats: boolean;
}

export function LineupPanel({ slots, filled, hideStats }: LineupPanelProps) {
  const picked = filled.filter((p): p is SquadPlayer => p !== null);
  const ratings = computeTeamRatings(slots, filled);

  return (
    <div className="lineup-panel">
      <div className="lineup-panel-header">
        <div>
          <p className="label">Your lineup</p>
          <p className="lineup-count-label">
            <strong className="num">{picked.length}</strong>/11 picked
          </p>
        </div>
        <div className="lineup-team-ovr">
          <span className="lineup-team-ovr-label">Team OVR</span>
          <span className="lineup-team-ovr-value num">
            {picked.length === 0 ? "—" : hideStats ? "??" : ratings.overall}
          </span>
        </div>
      </div>

      <div className="lineup-list">
        {slots.map((slot, i) => {
          const player = filled[i];
          return (
            <div
              key={`${slot.label}-${i}`}
              className={["lineup-row", player ? "" : "is-empty"]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="lineup-pos">{slot.label}</span>
              <span className="lineup-name">
                {player && <ClubFlag club={player.club} size="sm" />}
                <span className="lineup-name-text">
                  {player ? player.name : "Empty"}
                </span>
              </span>
              <span className="lineup-ovr num">
                {player ? (hideStats ? "??" : player.force) : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
