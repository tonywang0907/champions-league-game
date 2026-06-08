/**
 * Standard pitch markings on a 68 x 105 field (viewBox), GK end at the bottom.
 * Penalty arcs intersect the penalty-box edge and bulge toward the centre,
 * the way a real "D" does.
 */
export function PitchMarkings() {
  return (
    <svg
      className="pitch-markings"
      viewBox="0 0 68 105"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* Touchlines */}
      <rect x="2" y="2" width="64" height="101" rx="1" />

      {/* Halfway line + centre circle */}
      <line x1="2" y1="52.5" x2="66" y2="52.5" />
      <circle cx="34" cy="52.5" r="9.15" />
      <circle className="pitch-dot" cx="34" cy="52.5" r="0.7" />

      {/* Faint centre-circle emblem (premium accent) */}
      <g className="pitch-emblem" transform="translate(34 52.5)">
        <path
          className="pitch-emblem-star"
          d="M0 -4.2 L1.2 -1.3 L4.3 -1.3 L1.8 0.6 L2.7 3.6 L0 1.8 L-2.7 3.6 L-1.8 0.6 L-4.3 -1.3 L-1.2 -1.3 Z"
        />
      </g>

      {/* Top end (attacking) — arc bulges OUTSIDE the box toward midfield */}
      <rect x="13.84" y="2" width="40.32" height="16.5" />
      <rect x="24.84" y="2" width="18.32" height="5.5" />
      <circle className="pitch-dot" cx="34" cy="13.2" r="0.7" />
      <path d="M 26.54 18.5 A 9.15 9.15 0 0 0 41.46 18.5" />

      {/* Bottom end (goalkeeper) — arc bulges OUTSIDE the box toward midfield */}
      <rect x="13.84" y="86.5" width="40.32" height="16.5" />
      <rect x="24.84" y="97.5" width="18.32" height="5.5" />
      <circle className="pitch-dot" cx="34" cy="91.8" r="0.7" />
      <path d="M 26.54 86.5 A 9.15 9.15 0 0 1 41.46 86.5" />

      {/* Corner arcs */}
      <path d="M 2 4 A 2 2 0 0 0 4 2" />
      <path d="M 64 2 A 2 2 0 0 0 66 4" />
      <path d="M 66 101 A 2 2 0 0 0 64 103" />
      <path d="M 4 103 A 2 2 0 0 0 2 101" />
    </svg>
  );
}
