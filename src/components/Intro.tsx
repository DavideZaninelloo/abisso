"use client";

import { useEffect, useState } from "react";
import { descent, SCENE_READY_EVENT } from "@/lib/descent-state";

/** "Calibrating sonar" curtain, lifted when the first WebGL frame is drawn. */
export function Intro() {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (descent.sceneReady) {
      const t = window.setTimeout(() => setDone(true), 900);
      return () => window.clearTimeout(t);
    }
    let timer = 0;
    const finish = () => {
      timer = window.setTimeout(() => setDone(true), 900);
    };
    window.addEventListener(SCENE_READY_EVENT, finish, { once: true });
    // Never trap the visitor: lift the curtain anyway after a few seconds.
    const fallback = window.setTimeout(() => setDone(true), 6000);
    return () => {
      window.removeEventListener(SCENE_READY_EVENT, finish);
      window.clearTimeout(timer);
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <div
      className={[
        "fixed inset-0 z-50 flex items-center justify-center bg-abyss transition-opacity duration-[1400ms] ease-out",
        done ? "pointer-events-none opacity-0" : "opacity-100",
      ].join(" ")}
      aria-hidden={done}
    >
      <div className="relative flex flex-col items-center">
        <span className="relative block size-3">
          <span className="absolute inset-0 rounded-full bg-glow" />
          <span className="absolute inset-0 animate-[ping-sonar_2.2s_cubic-bezier(0.2,0.6,0.3,1)_infinite] rounded-full border border-glow/70" />
          <span className="absolute inset-0 animate-[ping-sonar_2.2s_cubic-bezier(0.2,0.6,0.3,1)_1.1s_infinite] rounded-full border border-glow/40" />
        </span>
        <p className="mt-14 font-mono text-[10px] uppercase tracking-[0.32em] text-ink/60" role="status">
          Calibrazione sonar…
        </p>
      </div>
    </div>
  );
}
