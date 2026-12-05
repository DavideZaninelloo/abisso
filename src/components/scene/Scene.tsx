"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import { descent, SCENE_READY_EVENT } from "@/lib/descent-state";
import { PALETTE, smoothstep } from "@/lib/descent";
import { WaterSurface } from "./WaterSurface";
import { LightRays } from "./LightRays";
import { ParticleLayer } from "./Particles";

const PALETTE_COLORS = PALETTE.map(([d, hex]) => [d, new THREE.Color(hex)] as const);

function paletteAt(depth: number, target: THREE.Color) {
  for (let i = 1; i < PALETTE_COLORS.length; i++) {
    const [d1, c1] = PALETTE_COLORS[i];
    const [d0, c0] = PALETTE_COLORS[i - 1];
    if (depth <= d1) return target.copy(c0).lerp(c1, (depth - d0) / (d1 - d0));
  }
  return target.copy(PALETTE_COLORS[PALETTE_COLORS.length - 1][1]);
}

/** Eases the depth, drives the camera and the water colour/fog. */
function DescentRig() {
  const { camera, scene } = useThree();
  const look = useRef({ pitch: 0.32, yaw: 0 });
  const color = useMemo(() => new THREE.Color(), []);
  const fog = useMemo(() => new THREE.FogExp2("#1e6f8c", 0.03), []);

  useEffect(() => {
    scene.fog = fog;
    scene.background = new THREE.Color("#1e6f8c");
    return () => {
      scene.fog = null;
    };
  }, [scene, fog]);

  useFrame((state, dt) => {
    const delta = Math.min(dt, 1 / 20);
    // Water is heavy: the camera lags behind the scroll.
    descent.smoothDepth = THREE.MathUtils.damp(descent.smoothDepth, descent.depth, 2.6, delta);
    const d = descent.smoothDepth;

    paletteAt(d, color);
    (scene.background as THREE.Color).copy(color);
    fog.color.copy(color);
    fog.density = THREE.MathUtils.lerp(0.028, 0.075, smoothstep(0, 1500, d));

    // Looking up at the surface at 0 m, levelling out as we sink.
    const basePitch = THREE.MathUtils.lerp(0.32, -0.04, smoothstep(0, 90, d));
    const targetPitch = basePitch + descent.pointer.y * 0.06;
    const targetYaw = -descent.pointer.x * 0.1;
    look.current.pitch = THREE.MathUtils.damp(look.current.pitch, targetPitch, 2, delta);
    look.current.yaw = THREE.MathUtils.damp(look.current.yaw, targetYaw, 2, delta);

    const t = state.clock.elapsedTime;
    camera.rotation.set(
      look.current.pitch + Math.sin(t * 0.21) * 0.008,
      look.current.yaw + Math.sin(t * 0.13) * 0.012,
      Math.sin(t * 0.27) * 0.01,
      "YXZ",
    );
  });

  return null;
}

/** Signals the DOM once the first frame is on screen. */
function ReadySignal() {
  const fired = useRef(false);
  useFrame(() => {
    if (fired.current) return;
    fired.current = true;
    descent.sceneReady = true;
    window.dispatchEvent(new Event(SCENE_READY_EVENT));
  });
  return null;
}

// Stable props for the particle layers (array identity matters for memoisation).
const SNOW_BOX: [number, number, number] = [44, 30, 44];
const SWARM_BOX: [number, number, number] = [30, 40, 30];

const snowBrightness = (d: number) => THREE.MathUtils.lerp(1, 0.16, smoothstep(0, 900, d));
const snowGlow = (d: number) => smoothstep(600, 1400, d);
const swarmOpacity = (d: number) => smoothstep(220, 420, d) * (1 - smoothstep(1100, 1700, d));
const one = () => 1;

export function Scene({ lowPower }: { lowPower: boolean }) {
  return (
    <>
      <DescentRig />
      <ReadySignal />
      <WaterSurface />
      <LightRays />

      {/* Plankton near the surface, marine snow below, occasional bioluminescent sparks. */}
      <ParticleLayer
        count={lowPower ? 2600 : 7000}
        box={SNOW_BOX}
        glowRatio={0.035}
        size={0.9}
        drift={0.06}
        depthFactor={0.35}
        color="#cfeff2"
        glowColor="#5cf2e3"
        getBrightness={snowBrightness}
        getGlowAmount={snowGlow}
        seed={11}
      />

      {/* Lanternfish: the nightly vertical migration in the twilight zone. */}
      <ParticleLayer
        count={lowPower ? 220 : 520}
        box={SWARM_BOX}
        glowRatio={1}
        size={1.1}
        drift={0.9}
        depthFactor={0.05}
        color="#5cf2e3"
        glowColor="#7ff7ec"
        getBrightness={one}
        getGlowAmount={one}
        getOpacity={swarmOpacity}
        seed={29}
      />

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom intensity={0.9} luminanceThreshold={0.55} luminanceSmoothing={0.25} mipmapBlur />
        <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.18} />
        <Vignette offset={0.28} darkness={0.75} />
      </EffectComposer>
    </>
  );
}
