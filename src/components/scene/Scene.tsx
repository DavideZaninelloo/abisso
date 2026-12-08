"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import { descent, SCENE_READY_EVENT } from "@/lib/descent-state";
import { PALETTE, WORLD_SCALE, depthToProgress, progressToDepth, smoothstep } from "@/lib/descent";
import { WaterSurface } from "./WaterSurface";
import { LightRays } from "./LightRays";
import { ParticleLayer } from "./Particles";
import { Torch } from "./Torch";
import { Jellyfish } from "./Jellyfish";
import { Lure } from "./Lure";
import { Seafloor, trenchOffset } from "./Seafloor";

const PALETTE_COLORS = PALETTE.map(([d, hex]) => [d, new THREE.Color(hex)] as const);

function paletteAt(depth: number, target: THREE.Color) {
  for (let i = 1; i < PALETTE_COLORS.length; i++) {
    const [d1, c1] = PALETTE_COLORS[i];
    const [d0, c0] = PALETTE_COLORS[i - 1];
    if (depth <= d1) return target.copy(c0).lerp(c1, (depth - d0) / (d1 - d0));
  }
  return target.copy(PALETTE_COLORS[PALETTE_COLORS.length - 1][1]);
}

/** Particle stream speed ceiling, in scene units per second. */
const MAX_STREAM_SPEED = 1.1;

/** Eases the descent, drives the camera, the torch aim and the water colour/fog. */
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

    // Lenis already smooths the scroll; the camera only filters frame jitter on
    // top of it, so the scene moves in step with the copy instead of trailing it.
    const previous = descent.smoothProgress;
    descent.smoothProgress = THREE.MathUtils.damp(previous, descent.progress, 18, delta);
    descent.smoothDepth = progressToDepth(descent.smoothProgress);
    const d = descent.smoothDepth;

    // The particle stream follows how fast we move through the page, not how many
    // metres that is: thousands of metres per scroll in the abyss would make it race.
    const progressSpeed = delta > 0 ? (descent.smoothProgress - previous) / delta : 0;
    const targetSpeed = THREE.MathUtils.clamp(
      progressSpeed * WORLD_SCALE * 0.5,
      -MAX_STREAM_SPEED,
      MAX_STREAM_SPEED,
    );
    descent.streamSpeed = THREE.MathUtils.damp(descent.streamSpeed, targetSpeed, 3, delta);
    descent.stream += descent.streamSpeed * delta;

    paletteAt(d, color);
    (scene.background as THREE.Color).copy(color);
    fog.color.copy(color);
    fog.density = THREE.MathUtils.lerp(0.028, 0.048, smoothstep(0, 1500, d));

    // Look up at the surface at 0 m, level out, then tilt down towards the seafloor.
    let basePitch = THREE.MathUtils.lerp(0.32, -0.04, smoothstep(0, 90, d));
    basePitch = THREE.MathUtils.lerp(basePitch, -0.36, smoothstep(3900, 5000, d));
    basePitch = THREE.MathUtils.lerp(basePitch, -0.14, smoothstep(5600, 8000, d));

    // The torch follows the pointer; with no pointer (touch, idle) it sweeps slowly.
    const t = state.clock.elapsedTime;
    const idle = performance.now() - descent.pointerMovedAt > 4000;
    const aimX = idle ? Math.sin(t * 0.31) * 0.45 : descent.pointer.x;
    const aimY = idle ? Math.sin(t * 0.23) * 0.22 - 0.12 : descent.pointer.y;
    descent.torch.x = THREE.MathUtils.damp(descent.torch.x, aimX, idle ? 1 : 6, delta);
    descent.torch.y = THREE.MathUtils.damp(descent.torch.y, aimY, idle ? 1 : 6, delta);

    const targetPitch = basePitch + descent.torch.y * 0.05;
    const targetYaw = -descent.torch.x * 0.08;
    look.current.pitch = THREE.MathUtils.damp(look.current.pitch, targetPitch, 2, delta);
    look.current.yaw = THREE.MathUtils.damp(look.current.yaw, targetYaw, 2, delta);

    camera.rotation.set(
      look.current.pitch + Math.sin(t * 0.21) * 0.008,
      look.current.yaw + Math.sin(t * 0.13) * 0.012,
      Math.sin(t * 0.27) * 0.01,
      "YXZ",
    );
  });

  return null;
}

/** Development only: exposes the renderer so headless checks can read its stats. */
function DevStats() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    (window as unknown as { __abissoGl?: THREE.WebGLRenderer }).__abissoGl = gl;
  }, [gl]);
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

/**
 * Objects anchored at a depth live in this group; it rises as the camera descends.
 * It follows the depth, not the raw scroll, so it holds still where the page
 * scrolls without going deeper (the surface pause and the final stop).
 */
function World({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current) return;
    group.current.position.y = depthToProgress(descent.smoothDepth) * WORLD_SCALE;
    group.current.position.x = -trenchOffset(descent.smoothDepth);
  });
  return <group ref={group}>{children}</group>;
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
      <DevStats />
      <WaterSurface />
      <LightRays />
      <Torch />

      {/* Plankton near the surface, marine snow below, occasional bioluminescent sparks. */}
      <ParticleLayer
        count={lowPower ? 2600 : 7000}
        box={SNOW_BOX}
        glowRatio={0.035}
        size={0.9}
        drift={0.06}
        streamFactor={1}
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
        drift={0.7}
        streamFactor={0.4}
        color="#5cf2e3"
        glowColor="#7ff7ec"
        getBrightness={one}
        getGlowAmount={one}
        getOpacity={swarmOpacity}
        seed={29}
      />

      <World>
        <Jellyfish />
        <Lure />
        <Seafloor lowPower={lowPower} />
      </World>

      <EffectComposer multisampling={0} enableNormalPass={false}>
        {/* Fewer blur levels on phones: most of the bloom cost, little visible difference. */}
        <Bloom
          intensity={0.9}
          luminanceThreshold={0.55}
          luminanceSmoothing={0.25}
          mipmapBlur
          levels={lowPower ? 5 : 8}
        />
        <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.18} />
        <Vignette offset={0.28} darkness={0.75} />
      </EffectComposer>
    </>
  );
}
