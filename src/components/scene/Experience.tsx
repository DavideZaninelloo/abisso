"use client";

import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { Scene } from "./Scene";

/** Fixed full-screen WebGL layer behind the page content. */
export default function Experience() {
  const [lowPower] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(max-width: 768px)").matches || navigator.hardwareConcurrency <= 4),
  );
  // Resolution range: the monitor starts at the top and steps down while the
  // frame rate stays under the device refresh, then climbs back when it can.
  // Never above the screen's own pixel ratio: extra pixels would be thrown away.
  const [[minDpr, maxDpr]] = useState(() => {
    const device = typeof window !== "undefined" ? window.devicePixelRatio : 1;
    const [lo, hi] = lowPower ? [0.75, 1.25] : [1, 1.75];
    return [Math.min(lo, device), Math.min(hi, device)];
  });
  const [dpr, setDpr] = useState(maxDpr);

  return (
    <div className="fixed inset-0 -z-10" aria-hidden="true">
      <Canvas
        dpr={dpr}
        camera={{ fov: 55, near: 0.1, far: 120, position: [0, 0, 0] }}
        gl={{
          antialias: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
      >
        <PerformanceMonitor
          factor={1}
          step={0.2}
          flipflops={4}
          onChange={({ factor }) => setDpr(Math.round((minDpr + (maxDpr - minDpr) * factor) * 20) / 20)}
          onFallback={() => setDpr(minDpr)}
        />
        <Scene lowPower={lowPower} />
      </Canvas>
    </div>
  );
}
