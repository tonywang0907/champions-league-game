import { ClubFlag } from "@/components/ClubFlag";
import { PitchMarkings } from "@/components/PitchMarkings";
import { FORMATIONS } from "@/lib/constants";
import { PITCH_COORDS } from "@/lib/pitch-layout";
import type { FormationId } from "@/lib/types";

// A recognisable dream XI for the landing preview (name + club code for flag).
// Order matches the 4-3-3 slot order: GK, RB, CB, CB, LB, DM, CM, AM, RW, ST, LW.
const PREVIEW_XI: { name: string; club: string }[] = [
  { name: "Courtois", club: "RMA" },
  { name: "Alexander-Arnold", club: "LIV" },
  { name: "Van Dijk", club: "LIV" },
  { name: "Ramos", club: "RMA" },
  { name: "Marcelo", club: "RMA" },
  { name: "Kroos", club: "RMA" },
  { name: "De Bruyne", club: "MCI" },
  { name: "Modric", club: "RMA" },
  { name: "Messi", club: "BAR" },
  { name: "Lewandowski", club: "BAY" },
  { name: "Ronaldo", club: "RMA" },
];

export function HomePitchPreview({
  formation = "4-3-3",
}: {
  formation?: FormationId;
}) {
  const coords = PITCH_COORDS[formation];

  return (
    <div className="home-preview-wrap">
      <div className="pitch-outer" style={{ maxWidth: 300 }}>
        <div className="pitch-wrap">
          <div className="pitch-field">
            <PitchMarkings />
            {coords.map((p, i) => {
              const player = PREVIEW_XI[i];
              return (
                <div
                  key={i}
                  className="marker filled"
                  style={{
                    left: `${p.x}%`,
                    top: `${p.y}%`,
                    pointerEvents: "none",
                  }}
                >
                  <span className="marker-badge is-filled">
                    <span className="marker-flag-wrap">
                      <ClubFlag club={player.club} size="sm" />
                    </span>
                  </span>
                  <span className="marker-name">{player.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
