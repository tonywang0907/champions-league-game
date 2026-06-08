"use client";

/**
 * Cohesive on-brand SVG decorations. All use currentColor / palette tokens so
 * they sit naturally on the cream + ink + gold Poeltl theme. No external
 * assets, no copyrighted logos.
 */

/**
 * A grass-pitch ground band — clearly reads as a football field. A perspective
 * pitch with mown stripes, halfway line, centre circle and penalty box,
 * anchored to the bottom of a section. Stays within its container.
 */
export function PitchGround({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1200 320"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id="pg-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--pitch)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--pitch-dark)" stopOpacity="1" />
        </linearGradient>
      </defs>

      {/* field, receding toward the horizon (narrower at top) */}
      <path d="M180 40 L1020 40 L1200 320 L0 320 Z" fill="url(#pg-grass)" />

      {/* mown stripes */}
      <g fill="#ffffff" opacity="0.05">
        <path d="M180 40 L1020 40 L1056 100 L144 100 Z" />
        <path d="M120 160 L1080 160 L1128 240 L72 240 Z" />
        <path d="M36 280 L1164 280 L1200 320 L0 320 Z" />
      </g>

      {/* markings */}
      <g
        stroke="var(--pitch-line)"
        strokeWidth="2"
        fill="none"
        opacity="0.7"
        vectorEffect="non-scaling-stroke"
      >
        {/* halfway line */}
        <line x1="150" y1="70" x2="1050" y2="70" />
        {/* centre circle (ellipse for perspective) */}
        <ellipse cx="600" cy="70" rx="120" ry="26" />
        {/* penalty box near the viewer */}
        <path d="M360 320 L360 235 L840 235 L840 320" />
        <path d="M480 320 L480 285 L720 285 L720 320" />
        {/* penalty arc */}
        <path d="M520 235 Q600 200 680 235" />
      </g>
    </svg>
  );
}

/** Kept for the play column's subtle backdrop — a low silhouette band. */
export function StadiumSilhouette({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1200 200"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
      focusable="false"
    >
      <path
        d="M0 200 L0 130 Q600 80 1200 130 L1200 200 Z"
        fill="currentColor"
        opacity="0.05"
      />
    </svg>
  );
}

/** A clean trophy mark — used as a hero motif and on champion results. */
export function TrophyMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      aria-hidden
      focusable="false"
      fill="none"
    >
      <path
        d="M20 8h24v10a12 12 0 0 1-24 0V8z"
        fill="currentColor"
        opacity="0.9"
      />
      <path
        d="M20 12h-6a6 6 0 0 0 6 6m24-6h6a6 6 0 0 1-6 6"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="28" y="30" width="8" height="10" fill="currentColor" />
      <path
        d="M20 44h24l-2 8H22l-2-8z"
        fill="currentColor"
      />
      <rect x="16" y="52" width="32" height="5" rx="1.5" fill="currentColor" />
      <circle cx="32" cy="16" r="3" fill="var(--md-surface)" opacity="0.6" />
    </svg>
  );
}

/** A stylised football, matching the dice/ball motif used elsewhere. */
export function BallMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      aria-hidden
      focusable="false"
    >
      <circle
        cx="24"
        cy="24"
        r="21"
        fill="var(--md-surface)"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path
        d="M24 9l5 3.6-1.9 5.9h-6.2L19 12.6 24 9z M11 22l5.6-.2 2 5.9-4.7 3.6L9.6 27 11 22z M37 22l1.4 5-4.3 4.3-4.7-3.6 2-5.9L37 22z M17 35l4.2-3 4.6 3-1.7 5.6h-5.4L17 35z"
        fill="currentColor"
      />
    </svg>
  );
}
