"use client";

import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr } from "@react-three/drei";
import * as THREE from "three";
import { Scene } from "./Scene";

/** Fixed full-screen WebGL layer behind the page content. */
export default function Experience() {
  const [lowPower] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(max-width: 768px)").matches || navigator.hardwareConcurrency <= 4),
  );

  return (
    <div className="fixed inset-0 -z-10" aria-hidden="true">
      <Canvas
        dpr={lowPower ? [1, 1.25] : [1, 1.75]}
        camera={{ fov: 55, near: 0.1, far: 120, position: [0, 0, 0] }}
        gl={{
          antialias: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
      >
        <AdaptiveDpr pixelated={false} />
        <Scene lowPower={lowPower} />
      </Canvas>
    </div>
  );
}
