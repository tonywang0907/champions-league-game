"use client";

import { ClubFlag } from "@/components/ClubFlag";
import type { DrawPair, SquadIndexEntry } from "@/lib/types";

interface RollPanelProps {
  current: DrawPair | null;
  index: SquadIndexEntry[];
  spinning: boolean;
  showDrawUI: boolean;
  clubCode: string;
  clubLabel: string;
  seasonLabel: string;
  rerollsLeft: number;
  canRerollClub: boolean;
  canRerollSeason: boolean;
  picksMade: number;
  onRoll: () => void;
  onRerollClub: () => void;
  onRerollSeason: () => void;
}

export function RollPanel({
  current,
  spinning,
  showDrawUI,
  clubCode,
  clubLabel,
  seasonLabel,
  rerollsLeft,
  canRerollClub,
  canRerollSeason,
  picksMade,
  onRoll,
  onRerollClub,
  onRerollSeason,
}: RollPanelProps) {
  return (
    <div className="roll-panel">
      {showDrawUI ? (
        <>
          <p className="label">{spinning ? "Drawing…" : "Drawn"}</p>

          <div
            className={[
              "draw-tiles",
              "slot-machine",
              spinning ? "is-spinning" : "snap-anim",
            ].join(" ")}
          >
            <div className="draw-tile club">
              <p className="draw-label">Club</p>
              <div className="slot-reel draw-club-reel">
                {clubCode && <ClubFlag club={clubCode} size="lg" />}
                <p className="draw-value slot-value" key={`club-${clubLabel}`}>
                  {clubLabel}
                </p>
              </div>
            </div>
            <div className="draw-tile season">
              <p className="draw-label">Season</p>
              <div className="slot-reel">
                <p
                  className="draw-value num slot-value"
                  key={`season-${seasonLabel}`}
                >
                  {seasonLabel}
                </p>
              </div>
            </div>
          </div>

          {!spinning && current && rerollsLeft > 0 && (
            <div className="reroll-box">
              <p className="reroll-label">
                {rerollsLeft} {rerollsLeft === 1 ? "reroll" : "rerolls"} left
              </p>
              <div className="reroll-btns">
                <button
                  type="button"
                  onClick={onRerollClub}
                  disabled={!canRerollClub}
                  className="btn btn-secondary reroll-btn"
                >
                  ↺ Another club
                </button>
                <button
                  type="button"
                  onClick={onRerollSeason}
                  disabled={!canRerollSeason}
                  className="btn btn-secondary reroll-btn"
                >
                  ↺ Another season
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="roll-idle">
          <p className="hint-text" style={{ textAlign: "left", marginTop: 0 }}>
            {picksMade > 0
              ? "Roll for your next pick."
              : "Roll to draw a club and season."}
          </p>
          <button
            type="button"
            onClick={onRoll}
            className="btn btn-roll"
          >
            <DiceIcon />
            <span>{picksMade > 0 ? "Roll again" : "Roll dice"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function DiceIcon() {
  return (
    <svg
      className="dice-icon"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        fill="currentColor"
        stroke="none"
      />
      <circle className="pip" cx="8" cy="8" r="1.7" />
      <circle className="pip" cx="16" cy="8" r="1.7" />
      <circle className="pip" cx="12" cy="12" r="1.7" />
      <circle className="pip" cx="8" cy="16" r="1.7" />
      <circle className="pip" cx="16" cy="16" r="1.7" />
    </svg>
  );
}
