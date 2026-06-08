"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ClubFlag } from "@/components/ClubFlag";
import { formatPlayerPositions } from "@/lib/positions";
import type { PlayerPickStatus } from "@/lib/team-stats";
import type { SquadPlayer } from "@/lib/types";

export interface PlayerRow {
  player: SquadPlayer;
  status: PlayerPickStatus;
}

interface PlayerListProps {
  rows: PlayerRow[];
  hideStats: boolean;
  clubCode: string;
  clubName: string;
  season: number;
  hasDraw: boolean;
  picksMade: number;
  selectedPlayerId: string | null;
  onSelect: (player: SquadPlayer) => void;
}

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function PlayerList({
  rows,
  hideStats,
  clubCode,
  clubName,
  season,
  hasDraw,
  picksMade,
  selectedPlayerId,
  onSelect,
}: PlayerListProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset the search whenever a new squad is drawn.
  useEffect(() => {
    setQuery("");
    setActiveIdx(0);
  }, [clubCode, season]);

  const available = rows.filter((r) => r.status === "available").length;

  // Available players float to the top; matching the query filters the list.
  const filtered = useMemo(() => {
    const q = normalize(query);
    const matches = q
      ? rows.filter((r) => normalize(r.player.name).includes(q))
      : rows;
    return [...matches].sort((a, b) => {
      const aAvail = a.status === "available" ? 0 : 1;
      const bAvail = b.status === "available" ? 0 : 1;
      if (aAvail !== bAvail) return aAvail - bAvail;
      return 0;
    });
  }, [rows, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!hasDraw) {
    return (
      <p className="hint-text" style={{ textAlign: "left" }}>
        {picksMade > 0
          ? "Roll for your next pick."
          : "Roll to draw a club and season."}
      </p>
    );
  }

  const firstSelectable = () =>
    filtered.findIndex((r) => r.status === "available");

  const move = (dir: 1 | -1) => {
    if (filtered.length === 0) return;
    let i = activeIdx;
    for (let n = 0; n < filtered.length; n++) {
      i = (i + dir + filtered.length) % filtered.length;
      if (filtered[i].status === "available") break;
    }
    setActiveIdx(i);
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-idx="${i}"]`
    );
    el?.scrollIntoView({ block: "nearest" });
  };

  const commit = (i: number) => {
    const row = filtered[i];
    if (row && row.status === "available") {
      onSelect(row.player);
      setQuery("");
      // Close the dropdown so the user can click a pitch slot to place them.
      inputRef.current?.blur();
      setFocused(false);
    }
  };

  return (
    <div className="squad-panel">
      <div className="squad-header">
        <div className="squad-club-row">
          {clubCode && <ClubFlag club={clubCode} size="md" />}
          <div>
            <p className="squad-club">{clubName}</p>
            <p className="squad-meta">
              {season} · {available} eligible
            </p>
          </div>
        </div>
      </div>

      <div className="player-search">
        <span className="player-search-icon" aria-hidden>
          ⌕
        </span>
        <input
          ref={inputRef}
          className="player-search-input"
          type="text"
          value={query}
          placeholder="Search a player…"
          autoComplete="off"
          spellCheck={false}
          aria-label="Search a player to draft"
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={() => {
            // Delay so a click on a row still registers before closing.
            blurTimer.current = setTimeout(() => setFocused(false), 120);
          }}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              inputRef.current?.blur();
              return;
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (filtered[activeIdx]?.status !== "available") {
                const f = firstSelectable();
                if (f >= 0) setActiveIdx(f);
                else move(1);
              } else {
                move(1);
              }
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            } else if (e.key === "Enter") {
              e.preventDefault();
              commit(activeIdx);
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="player-search-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            ✕
          </button>
        )}
      </div>

      {focused && (
      <div className="squad-list" ref={listRef}>
        {filtered.map(({ player, status }, i) => {
          const disabled = status !== "available";
          const selected = selectedPlayerId === player.playerId;
          const active = i === activeIdx && !disabled;

          return (
            <div
              key={player.playerId}
              data-idx={i}
              className={[
                "squad-row",
                disabled ? "is-disabled" : "",
                selected ? "is-selected" : "",
                active ? "is-active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => !disabled && commit(i)}
              onMouseEnter={() => !disabled && setActiveIdx(i)}
              role="button"
              tabIndex={disabled ? -1 : 0}
              onKeyDown={(e) => {
                if (!disabled && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  commit(i);
                }
              }}
            >
              <span
                className="squad-pos"
                title={formatPlayerPositions(player.positions)}
              >
                {formatPlayerPositions(player.positions)}
              </span>
              <span className="squad-name">
                {player.name}
                {player.legend && !disabled && (
                  <span className="legend-dot">★</span>
                )}
              </span>
              <span className="squad-ovr">
                {hideStats ? "??" : player.force}
              </span>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <p className="squad-empty">No players match “{query}”.</p>
        )}
      </div>
      )}

      {available === 0 && rows.length > 0 && (
        <p className="squad-warn">No eligible players. Reroll the draw.</p>
      )}
    </div>
  );
}
