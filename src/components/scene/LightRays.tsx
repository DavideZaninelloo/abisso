"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { descent } from "@/lib/descent-state";
import { seededRandom } from "@/lib/random";
import { smoothstep } from "@/lib/descent";

const vertexShader = /* glsl */ `
varying vec2 vUv;
varying float vDist;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uSeed;
varying vec2 vUv;
varying float vDist;

void main() {
  float edge = pow(sin(vUv.x * 3.14159), 6.0);
  // Long soft tail: shafts dissolve well before their geometry ends.
  float fall = smoothstep(0.3, 0.85, vUv.y);
  fall *= fall * fall;
  // Soft entry just under the surface instead of a hard edge.
  fall *= smoothstep(1.0, 0.8, vUv.y);
  // Fade shafts that pass close to the camera so they never read as solid planes.
  float near = smoothstep(5.0, 16.0, vDist);
  float flicker = 0.7 + 0.3 * sin(uTime * 0.5 + uSeed * 12.0 + vUv.y * 4.0);
  float alpha = edge * fall * flicker * near * uOpacity;
  gl_FragColor = vec4(vec3(0.72, 0.95, 1.0), alpha * 0.16);
}
`;

type Ray = {
  position: [number, number, number];
  rotation: [number, number, number];
  width: number;
  seed: number;
};

const RAY_COUNT = 14;
const RAY_HEIGHT = 46;

/** Volumetric-looking sun shafts: additive planes, fading out by ~250 m. */
export function LightRays() {
  const group = useRef<THREE.Group>(null);

  const rays = useMemo<Ray[]>(() => {
    const rand = seededRandom(7);
    return Array.from({ length: RAY_COUNT }, () => ({
      position: [(rand() - 0.5) * 40, 0, -10 - rand() * 28],
      rotation: [0, (rand() - 0.5) * 1.2, 0.18 + (rand() - 0.5) * 0.12],
      width: 0.6 + rand() * 2.6,
      seed: rand(),
    }));
  }, []);

  const materials = useMemo(
    () =>
      rays.map(
        (ray) =>
          new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: {
              uTime: { value: 0 },
              uOpacity: { value: 1 },
              uSeed: { value: ray.seed },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          }),
      ),
    [rays],
  );

  useFrame((state) => {
    const d = descent.smoothDepth;
    const opacity = 1 - smoothstep(30, 260, d);
    for (const m of materials) {
      m.uniforms.uTime.value = state.clock.elapsedTime;
      m.uniforms.uOpacity.value = opacity;
    }
    if (group.current) {
      // Rays hang from the surface, so they rise and thin out as we descend.
      group.current.position.y = 4 - RAY_HEIGHT / 2 + d * 0.09;
      group.current.visible = opacity > 0.001;
    }
  });

  return (
    <group ref={group}>
      {rays.map((ray, i) => (
        <mesh key={i} position={ray.position} rotation={ray.rotation} material={materials[i]}>
          <planeGeometry args={[ray.width, RAY_HEIGHT]} />
        </mesh>
      ))}
    </group>
  );
}
