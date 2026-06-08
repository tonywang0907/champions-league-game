"use client";

import { Fragment, useCallback, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { ClubFlag } from "@/components/ClubFlag";
import { TrophyMark } from "@/components/Decorations";
import type { MatchResult, SimResult } from "@/lib/types";

const PHASE_LABELS: Record<string, string> = {
  LEAGUE: "League phase",
  PO: "Knockout playoff",
  R16: "Round of 16",
  QF: "Quarter-final",
  SF: "Semi-final",
  FINAL: "Final",
};

interface SimViewProps {
  result: SimResult;
  clubNames: Record<string, string>;
  eraLabel: string;
  onPlayAgain: () => void;
}

function matchStatus(m: MatchResult): {
  text: string;
  tone: "win" | "loss" | "draw";
} {
  if (m.penalties) {
    return m.advanced
      ? { text: "W (pens)", tone: "win" }
      : { text: "L (pens)", tone: "loss" };
  }
  if (m.outcome === "V") return { text: "Win", tone: "win" };
  if (m.outcome === "D") return { text: "Loss", tone: "loss" };
  return { text: "Draw", tone: "draw" };
}

export function SimView({
  result,
  clubNames,
  eraLabel,
  onPlayAgain,
}: SimViewProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const title = result.perfect
    ? "Undefeated champions"
    : result.champion
      ? "Champions of Europe"
      : "Knocked out";

  const subtitle = result.champion
    ? `Champions after ${result.games} games.`
    : result.exitRound
      ? `Out in the ${result.exitRound.toLowerCase()} after ${result.games} games.`
      : "The run ended early.";

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }, []);

  const saveImage = useCallback(async () => {
    const node = cardRef.current;
    if (!node) return;
    setBusy(true);
    node.classList.add("is-capturing");
    // Force a fixed, phone-friendly export width via inline style (beats any
    // cascade), then let layout settle before snapshotting.
    const EXPORT_W = 600;
    node.style.width = `${EXPORT_W}px`;
    node.style.maxWidth = `${EXPORT_W}px`;
    node.style.flex = "none";
    node.style.height = "auto";
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    try {
      const height = node.scrollHeight;
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: "#fbf5ea",
        width: EXPORT_W,
        height,
      });
      const a = document.createElement("a");
      a.download = "ucl-draft-result.png";
      a.href = dataUrl;
      a.click();
      flash("Image saved");
    } catch {
      flash("Could not save image");
    } finally {
      node.classList.remove("is-capturing");
      node.style.width = "";
      node.style.maxWidth = "";
      node.style.flex = "";
      node.style.height = "";
      setBusy(false);
    }
  }, [flash]);

  const shareUrl = typeof window !== "undefined" ? window.location.origin : "";
  const shareText = result.champion
    ? `I went ${result.record} and won the Champions League with a ${result.teamOvr} OVR side. Can you win it?`
    : `My Champions League run ended ${result.record}. Can you win it?`;

  const shareToX = useCallback(() => {
    const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      shareText
    )}&url=${encodeURIComponent(shareUrl)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }, [shareText, shareUrl]);

  const copyLink = useCallback(async () => {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav?.share) {
      try {
        await nav.share({ title: "UCL Draft", text: shareText, url: shareUrl });
        return;
      } catch {
        return;
      }
    }
    try {
      await nav?.clipboard?.writeText(`${shareText} ${shareUrl}`.trim());
      flash("Link copied");
    } catch {
      flash("Could not copy");
    }
  }, [shareText, shareUrl, flash]);

  const diff = result.gf - result.ga;

  return (
    <div className="sim-screen">
      <div className="sim-card" ref={cardRef}>
        <div className={`sim-hero ${result.champion ? "is-champ" : "is-out"}`}>
          {result.champion && <TrophyMark className="sim-hero-trophy" />}
          <div className="sim-hero-main">
            <span className="sim-eyebrow">{eraLabel}</span>
            <h1 className="sim-title">{title}</h1>
            <p className="sim-subtitle">{subtitle}</p>
            {result.badge && <span className="sim-badge">{result.badge}</span>}
          </div>
          <div className="sim-scoreline">
            <Stat label="Record (W-D-L)" value={result.record} />
            <Stat label="Goals" value={`${result.gf}–${result.ga}`} />
            <Stat label="Diff" value={`${diff >= 0 ? "+" : ""}${diff}`} />
            <Stat label="Team OVR" value={String(result.teamOvr)} />
          </div>
        </div>

        <div className="sim-matches">
          {result.campaign.map((m, i) => {
            const status = matchStatus(m);
            const oppName = clubNames[m.oppClub] ?? m.oppClub;
            const prevPhase = i > 0 ? result.campaign[i - 1].phase : null;
            const showHeader = m.phase !== prevPhase;
            const legMatch = m.round.match(/\((1st|2nd) leg\)/);
            const shortRound = legMatch ? `${legMatch[1]} leg` : m.round;
            return (
              <Fragment key={i}>
                {showHeader && (
                  <p className="rm-section">{PHASE_LABELS[m.phase] ?? m.phase}</p>
                )}
                <div className="result-match">
                  <span className="rm-round">{shortRound}</span>
                  <span className="rm-opp">
                    {m.oppClub && <ClubFlag club={m.oppClub} size="sm" />}
                    <span className="rm-opp-name">{oppName}</span>
                    {m.oppSeason ? (
                      <span className="rm-opp-year">’{String(m.oppSeason).slice(2)}</span>
                    ) : null}
                  </span>
                  <span className="rm-score num">
                    {m.gf}–{m.ga}
                  </span>
                  <span className={`rm-status is-${status.tone}`}>
                    {status.text}
                  </span>
                </div>
              </Fragment>
            );
          })}
        </div>

        <div className="sim-capture-tag" aria-hidden>
          ⚽ UCL Draft
        </div>
      </div>

      <div className="sim-actions">
        <button type="button" onClick={onPlayAgain} className="btn btn-primary">
          Play again
        </button>
        <button type="button" onClick={shareToX} className="btn btn-x">
          <XLogo />
          Share on X
        </button>
        <button
          type="button"
          onClick={saveImage}
          disabled={busy}
          className="btn btn-secondary"
        >
          {busy ? "Saving…" : "Save image"}
        </button>
        <button type="button" onClick={copyLink} className="btn btn-secondary">
          Copy link
        </button>
      </div>

      {toast && <div className="sim-toast">{toast}</div>}
    </div>
  );
}

function XLogo() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.66l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="sim-stat">
      <span className="sim-stat-value num">{value}</span>
      <span className="sim-stat-label">{label}</span>
    </div>
  );
}
