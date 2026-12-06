"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { descent } from "@/lib/descent-state";
import { seededRandom } from "@/lib/random";
import { torchPower } from "./Torch";

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uScale;
uniform vec2 uTorch;
uniform float uAspect;

attribute float aSize;
attribute float aSeed;
attribute float aHeight;

varying float vLit;
varying float vFade;
varying float vSeed;

void main() {
  vec3 p = position;
  // A slow current drags the silt along and lets it billow up and settle back.
  float t = uTime * (0.05 + aSeed * 0.05) + aSeed * 30.0;
  p.x += sin(t) * 0.6 + uTime * 0.04;
  p.z += cos(t * 0.8) * 0.5;
  p.y += sin(t * 1.3) * 0.12 * (0.4 + aHeight);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;

  // World-sized puffs: a cloud keeps its size on screen as it would in water.
  float swell = 1.0 + 0.15 * sin(uTime * 0.2 + aSeed * 12.0);
  gl_PointSize = aSize * swell * uScale / max(dist, 0.5);

  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 delta = (ndc - uTorch) * vec2(uAspect, 1.0);
  vLit = smoothstep(0.7, 0.0, length(delta)) * smoothstep(26.0, 3.0, dist);

  // Gone in the distance, and thinned out right at the lens so a puff never
  // fills the whole frame.
  vFade = smoothstep(34.0, 14.0, dist) * smoothstep(1.2, 4.0, dist) * (1.0 - aHeight * 0.6);
  vSeed = aSeed;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTorchPower;

varying float vLit;
varying float vFade;
varying float vSeed;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  // A ragged puff rather than a disc: the radial falloff is broken up by noise.
  vec2 uv = gl_PointCoord - 0.5;
  float angle = vSeed * 6.2831;
  uv = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * uv;
  float n = noise(uv * 4.0 + vSeed * 17.0) * 0.6 + noise(uv * 9.0 - vSeed * 5.0) * 0.4;
  float puff = smoothstep(0.5, 0.05, length(uv) + (n - 0.5) * 0.35);
  if (puff <= 0.001) discard;

  float lit = vLit * uTorchPower;
  vec3 col = uColor * (0.25 + lit * 1.3);
  float alpha = puff * vFade * uOpacity * (0.35 + lit * 0.65);
  gl_FragColor = vec4(col, alpha);
}
`;

type Ground = {
  heightAt: (x: number, z: number) => number;
  trenchAt: (x: number, z: number) => number;
};

/**
 * Silt stirred up off the bottom: a low haze of soft puffs hugging the plain and
 * the trench floor, drifting with a slow current and shown up by the torch.
 */
export function SedimentCloud({
  ground,
  trenchX,
  lowPower,
}: {
  ground: Ground;
  trenchX: number;
  lowPower: boolean;
}) {
  const geometry = useMemo(() => {
    const rand = seededRandom(97);
    const count = lowPower ? 140 : 320;
    const positions: number[] = [];
    const sizes: number[] = [];
    const seeds: number[] = [];
    const heights: number[] = [];
    for (let tries = 0; sizes.length < count && tries < count * 10; tries++) {
      // Two thirds on the trench floor, where the camera ends up; the rest on the plain.
      const onTrench = rand() < 0.66;
      const x = onTrench ? trenchX + (rand() - 0.5) * 7 : -14 + rand() * 30;
      const z = -46 + rand() * 54;
      const wall = ground.trenchAt(x, z);
      if (onTrench ? wall < 0.9 : wall > 0.1) continue;
      // Densest right on the ground, thinning out upwards.
      const h = Math.pow(rand(), 2.2);
      positions.push(x, ground.heightAt(x, z) + 0.15 + h * 1.6, z);
      sizes.push(1.2 + rand() * 2.4);
      seeds.push(rand());
      heights.push(h);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
    g.setAttribute("aHeight", new THREE.Float32BufferAttribute(heights, 1));
    g.computeBoundingSphere();
    return g;
  }, [ground, trenchX, lowPower]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uScale: { value: 1 },
          uTorch: { value: new THREE.Vector2() },
          uAspect: { value: 1 },
          uTorchPower: { value: 1 },
          uColor: { value: new THREE.Color("#9aa4a3") },
          uOpacity: { value: 0.22 },
        },
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    const u = material.uniforms;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uTime.value = state.clock.elapsedTime;
    // Pixels per scene unit at distance 1, in drawing-buffer pixels.
    u.uScale.value =
      (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    u.uTorch.value.set(descent.torch.x, descent.torch.y);
    u.uAspect.value = state.size.width / Math.max(1, state.size.height);
    u.uTorchPower.value = torchPower(descent.smoothDepth);
  });

  return <points geometry={geometry} material={material} />;
}
