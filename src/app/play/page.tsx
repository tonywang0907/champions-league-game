import { Suspense } from "react";
import { Game } from "@/components/Game";

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <p className="label" style={{ padding: 32, textAlign: "center" }}>
          Loading…
        </p>
      }
    >
      <Game />
    </Suspense>
  );
}
