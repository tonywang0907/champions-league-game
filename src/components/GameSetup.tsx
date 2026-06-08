"use client";

import { FORMATION_IDS, MODE_CONFIG } from "@/lib/constants";
import type { FormationId, GameMode } from "@/lib/types";

const MODES = Object.keys(MODE_CONFIG) as GameMode[];

interface GameSetupProps {
  mode: GameMode;
  formation: FormationId;
  onModeChange: (mode: GameMode) => void;
  onFormationChange: (formation: FormationId) => void;
  onStart: () => void;
}

export function GameSetup({
  mode,
  formation,
  onModeChange,
  onFormationChange,
  onStart,
}: GameSetupProps) {
  return (
    <div className="game-setup">
      <fieldset className="setup-field">
        <legend className="setup-label">Difficulty</legend>
        <div className="choice-list" role="radiogroup" aria-label="Difficulty">
          {MODES.map((m) => {
            const selected = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`choice-card ${selected ? "is-selected" : ""}`}
                onClick={() => onModeChange(m)}
              >
                <span className="choice-marker" aria-hidden />
                <span className="choice-body">
                  <span className="choice-title">{MODE_CONFIG[m].label}</span>
                  <span className="choice-desc">{MODE_CONFIG[m].hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="setup-field">
        <legend className="setup-label">Formation</legend>
        <div
          className="formation-grid"
          role="radiogroup"
          aria-label="Formation"
        >
          {FORMATION_IDS.map((f) => {
            const selected = formation === f;
            return (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`formation-chip ${selected ? "is-selected" : ""}`}
                onClick={() => onFormationChange(f)}
              >
                {f}
              </button>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        onClick={onStart}
        className="btn btn-primary setup-start"
      >
        Start game
      </button>
    </div>
  );
}
