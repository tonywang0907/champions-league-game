"use client";

import { useState } from "react";
import { clubCountry, clubFlagUrl, type FlagSize } from "@/lib/club-flags";

const FLAG_DIMS: Record<FlagSize, { w: number; h: number }> = {
  sm: { w: 24, h: 18 },
  md: { w: 32, h: 24 },
  lg: { w: 48, h: 36 },
};

interface ClubFlagProps {
  club: string;
  size?: FlagSize;
  className?: string;
}

export function ClubFlag({ club, size = "md", className = "" }: ClubFlagProps) {
  const [failed, setFailed] = useState(false);
  const src = clubFlagUrl(club);
  const country = clubCountry(club);
  const dims = FLAG_DIMS[size];

  if (!club || !src || failed) {
    return (
      <span
        className={["club-flag-fallback", `club-flag-${size}`, className]
          .filter(Boolean)
          .join(" ")}
        aria-hidden
      >
        {country === "XX" ? "⚽" : country}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={["club-flag", `club-flag-${size}`, className]
        .filter(Boolean)
        .join(" ")}
      width={dims.w}
      height={dims.h}
      loading="eager"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
