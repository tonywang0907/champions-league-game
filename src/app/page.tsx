"use client";

import { useRouter } from "next/navigation";
import { HomePitchPreview } from "@/components/HomePitchPreview";
import { PitchGround, TrophyMark } from "@/components/Decorations";
import { SocialLinks } from "@/components/SocialLinks";

export default function Home() {
  const router = useRouter();

  return (
    <div className="home-shell">
      <PitchGround className="home-pitch-bg" />
      <div className="home-wrap">
        <div className="home-grid">
        <div className="home-setup">
          <p className="home-kicker">Champions League draft game</p>

          <h1 className="home-title">
            Win the <em>Champions League</em>.
            <TrophyMark className="home-trophy" />
          </h1>

          <p className="home-sub">
            Draft a side from random clubs and seasons, then win every round
            to lift the trophy.
          </p>

          <button
            type="button"
            onClick={() => router.push("/play")}
            className="btn btn-primary home-cta"
          >
            Start a run
          </button>

          <SocialLinks />
        </div>

        <HomePitchPreview formation="4-3-3" />
      </div>

      <ol className="home-steps">
        <li className="how-step">
          <span className="step-no">1</span>
          <div>
            <p className="step-t">Draw</p>
            <p className="step-d">A random club and season.</p>
          </div>
        </li>
        <li className="how-step">
          <span className="step-no">2</span>
          <div>
            <p className="step-t">Draft</p>
            <p className="step-d">Pick players onto the pitch.</p>
          </div>
        </li>
        <li className="how-step">
          <span className="step-no">3</span>
          <div>
            <p className="step-t">Simulate</p>
            <p className="step-d">League phase to the final.</p>
          </div>
        </li>
        </ol>
      </div>
    </div>
  );
}

