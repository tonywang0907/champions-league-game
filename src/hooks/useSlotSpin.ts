"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DrawPair, SquadIndexEntry } from "@/lib/types";

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function useSlotSpin(
  draw: DrawPair | null,
  index: SquadIndexEntry[]
) {
  const [spinning, setSpinning] = useState(false);
  const [displayClub, setDisplayClub] = useState("");
  const [displayClubCode, setDisplayClubCode] = useState("");
  const [displaySeason, setDisplaySeason] = useState("");
  const drawKey = draw ? `${draw.club}:${draw.season}` : null;
  const prevKeyRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clubPool = useMemo(() => {
    const seen = new Set<string>();
    return index.filter((e) => {
      if (seen.has(e.club)) return false;
      seen.add(e.club);
      return true;
    });
  }, [index]);

  const clubNames = useMemo(() => clubPool.map((e) => e.name), [clubPool]);
  const clubCodes = useMemo(() => clubPool.map((e) => e.club), [clubPool]);
  const seasons = useMemo(
    () => [...new Set(index.map((e) => e.season))].map(String),
    [index]
  );

  const resolvedClub =
    draw &&
    (index.find((e) => e.club === draw.club && e.season === draw.season)?.name ??
      index.find((e) => e.club === draw.club)?.name);

  useLayoutEffect(() => {
    if (!drawKey || drawKey === prevKeyRef.current) return;
    prevKeyRef.current = drawKey;

    if (timerRef.current) clearTimeout(timerRef.current);

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || clubNames.length === 0) {
      setSpinning(false);
      return;
    }

    setSpinning(true);
    if (clubPool.length) {
      const entry = pickRandom(clubPool);
      setDisplayClub(entry.name);
      setDisplayClubCode(entry.club);
    }
    if (seasons.length) setDisplaySeason(pickRandom(seasons));

    let delay = 55;
    let elapsed = 0;

    const tick = () => {
      if (clubPool.length) {
        const entry = pickRandom(clubPool);
        setDisplayClub(entry.name);
        setDisplayClubCode(entry.club);
      }
      if (seasons.length) setDisplaySeason(pickRandom(seasons));
      elapsed += delay;
      delay = Math.min(delay * 1.18, 180);
      if (elapsed < 1050) {
        timerRef.current = setTimeout(tick, delay);
      } else {
        setSpinning(false);
      }
    };

    timerRef.current = setTimeout(tick, delay);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [drawKey, clubPool, clubNames, seasons]);

  useLayoutEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showDrawUI = spinning || draw !== null;

  return {
    spinning,
    showDrawUI,
    clubCode: spinning ? displayClubCode : (draw?.club ?? ""),
    clubLabel: spinning ? displayClub : (resolvedClub ?? "—"),
    seasonLabel: spinning ? displaySeason : (draw?.season.toString() ?? "—"),
  };
}
