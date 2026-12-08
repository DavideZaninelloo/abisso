"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { descent } from "@/lib/descent-state";
import { seededRandom } from "@/lib/random";
import { torchPower } from "./Torch";

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uOffset;
uniform float uDrift;
uniform vec3 uBox;
uniform float uPixelRatio;
uniform float uSize;
uniform vec2 uTorch;
uniform float uAspect;

attribute float aSize;
attribute float aSeed;
attribute float aGlow;

varying float vGlow;
varying float vTwinkle;
varying float vDist;
varying float vLit;

void main() {
  vec3 p = position;
  // Particles wrap vertically inside a box around the camera: descending
  // pushes them upward, which is what sells the motion.
  p.y = mod(p.y + uOffset + uTime * uDrift * (0.4 + aSeed), uBox.y) - uBox.y * 0.5;
  p.x += sin(uTime * 0.17 + aSeed * 6.2831) * 0.35;
  p.z += cos(uTime * 0.13 + aSeed * 4.0) * 0.35;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // Lit by the submarine torch: screen-space distance from the beam centre.
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 delta = (ndc - uTorch) * vec2(uAspect, 1.0);
  vLit = smoothstep(0.55, 0.0, length(delta)) * smoothstep(40.0, 4.0, -mv.z);

  float size = uSize * aSize * mix(1.0, 1.8, aGlow);
  gl_PointSize = size * uPixelRatio * (30.0 / max(-mv.z, 0.5));

  vGlow = aGlow;
  vTwinkle = 0.5 + 0.5 * sin(uTime * (0.8 + aSeed * 2.5) + aSeed * 40.0);
  vDist = -mv.z;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uGlowColor;
uniform float uBrightness;
uniform float uGlowAmount;
uniform float uOpacity;
uniform float uFar;
uniform float uTorchPower;

varying float vGlow;
varying float vTwinkle;
varying float vDist;
varying float vLit;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float disc = smoothstep(0.5, 0.0, d);
  float glow = vGlow * uGlowAmount;

  float lit = vLit * uTorchPower;
  float brightness = uBrightness + lit * 1.4;
  vec3 col = mix(uColor * brightness, uGlowColor * (0.4 + 2.2 * vTwinkle), glow);
  float alpha = disc * mix(0.55 * brightness, 1.0, glow);
  alpha *= 1.0 - smoothstep(uFar * 0.6, uFar, vDist);
  alpha *= uOpacity;
  gl_FragColor = vec4(col, alpha);
}
`;

export type ParticleLayerProps = {
  count: number;
  box: [number, number, number];
  /** Fraction of particles that are bioluminescent. */
  glowRatio: number;
  size: number;
  /** Upward drift speed, independent of scrolling. */
  drift: number;
  /** Share of the descent stream applied to this layer (parallax). */
  streamFactor: number;
  color: string;
  glowColor: string;
  /** Per-frame values derived from the smoothed depth. */
  getBrightness: (depth: number) => number;
  getGlowAmount: (depth: number) => number;
  getOpacity?: (depth: number) => number;
  seed: number;
};

export function ParticleLayer({
  count,
  box,
  glowRatio,
  size,
  drift,
  streamFactor,
  color,
  glowColor,
  getBrightness,
  getGlowAmount,
  getOpacity,
  seed,
}: ParticleLayerProps) {
  const dpr = useThree((s) => s.viewport.dpr);
  const points = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const rand = seededRandom(seed);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const seeds = new Float32Array(count);
    const glows = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * box[0];
      positions[i * 3 + 1] = rand() * box[1];
      positions[i * 3 + 2] = (rand() - 0.5) * box[2];
      sizes[i] = 0.35 + rand() * rand() * 1.4;
      seeds[i] = rand();
      glows[i] = rand() < glowRatio ? 1 : 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    g.setAttribute("aGlow", new THREE.BufferAttribute(glows, 1));
    // The vertex shader moves points freely inside the box; skip frustum culling.
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    return g;
  }, [count, box, glowRatio, seed]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uOffset: { value: 0 },
          uDrift: { value: drift },
          uBox: { value: new THREE.Vector3(...box) },
          uPixelRatio: { value: 1 },
          uSize: { value: size },
          uColor: { value: new THREE.Color(color) },
          uGlowColor: { value: new THREE.Color(glowColor) },
          uBrightness: { value: 1 },
          uGlowAmount: { value: 0 },
          uOpacity: { value: 1 },
          uFar: { value: box[2] * 0.6 },
          uTorch: { value: new THREE.Vector2() },
          uAspect: { value: 1 },
          uTorchPower: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [drift, box, size, color, glowColor],
  );

  useFrame((state) => {
    const d = descent.smoothDepth;
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uOffset.value = descent.stream * streamFactor;
    u.uTorch.value.set(descent.torch.x, descent.torch.y);
    u.uAspect.value = state.size.width / Math.max(1, state.size.height);
    u.uTorchPower.value = torchPower(d);
    u.uPixelRatio.value = dpr;
    u.uBrightness.value = getBrightness(d);
    u.uGlowAmount.value = getGlowAmount(d);
    u.uOpacity.value = getOpacity ? getOpacity(d) : 1;
    if (points.current) points.current.visible = u.uOpacity.value > 0.001;
  });

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}
