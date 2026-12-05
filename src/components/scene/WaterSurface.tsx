"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { descent } from "@/lib/descent-state";
import { smoothstep } from "@/lib/descent";
import { NOISE_GLSL } from "./glsl";

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// The surface seen from below: a bright "Snell's window" overhead, moving caustic
// ripples inside it, and the dark total-reflection ring outside it.
const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
${NOISE_GLSL}

void main() {
  vec2 p = vUv * 9.0;
  float n1 = fbm(p + vec2(uTime * 0.09, uTime * 0.05));
  float n2 = fbm(p * 1.6 - vec2(uTime * 0.06, -uTime * 0.04));
  float caustic = pow(1.0 - abs(n1 - n2), 9.0);

  float d = distance(vUv, vec2(0.5));
  // Snell's window: a ~97° cone, so its radius is about 1.1x the distance to the surface.
  float window = 1.0 - smoothstep(0.02, 0.17, d);

  vec3 deep = vec3(0.04, 0.27, 0.36);
  vec3 sky = vec3(0.55, 0.78, 0.85);
  vec3 col = mix(deep, sky, window * window);
  col += caustic * (0.12 + 0.45 * window) * vec3(0.8, 1.0, 1.0);

  float edge = 1.0 - smoothstep(0.38, 0.5, d);
  float alpha = uOpacity * edge * (0.35 + 0.5 * window);
  gl_FragColor = vec4(col, alpha);
}
`;

/** Distance (in scene units) between the camera and the surface at 0 m. */
const SURFACE_OFFSET = 4;

export function WaterSurface() {
  const mesh = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 1 } }),
    [],
  );

  useFrame((state) => {
    const d = descent.smoothDepth;
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uOpacity.value = 1 - smoothstep(20, 160, d);
    if (mesh.current) {
      mesh.current.position.y = SURFACE_OFFSET + d * 0.09;
      mesh.current.visible = uniforms.uOpacity.value > 0.001;
    }
  });

  return (
    <mesh ref={mesh} rotation={[Math.PI / 2, 0, 0]} renderOrder={-1}>
      <planeGeometry args={[60, 60, 1, 1]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        fog={false}
      />
    </mesh>
  );
}
