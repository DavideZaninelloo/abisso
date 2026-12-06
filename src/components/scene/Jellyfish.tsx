"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { descent } from "@/lib/descent-state";
import { worldY } from "@/lib/descent";
import { seededRandom } from "@/lib/random";

const TENTACLES = 9;
const TENTACLE_SEGMENTS = 22;

const bellVertex = /* glsl */ `
uniform float uTime;
uniform float uSeed;
varying vec3 vNormal;
varying vec3 vView;
varying float vHeight;

void main() {
  // Swimming pulse: the bell contracts sideways and stretches up, then relaxes.
  float pulse = sin(uTime * 1.5 + uSeed * 6.28);
  vec3 p = position;
  float rim = 1.0 - p.y;
  p.xz *= 1.0 + 0.13 * pulse * rim;
  p.y *= 1.0 - 0.1 * pulse;
  vHeight = position.y;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = normalize(-mv.xyz);
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const bellFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uFlash;
uniform float uVisible;
varying vec3 vNormal;
varying vec3 vView;
varying float vHeight;

void main() {
  // Translucent body: bright at the silhouette, almost clear facing the camera.
  float fresnel = pow(1.0 - abs(dot(vNormal, vView)), 2.2);
  float rimBand = smoothstep(0.25, 0.0, vHeight) * 0.6;
  float glow = fresnel * 0.9 + rimBand + 0.06;
  vec3 col = uColor * glow * (0.55 + uFlash * 2.4);
  gl_FragColor = vec4(col * uVisible, 1.0);
}
`;

const tentacleVertex = /* glsl */ `
uniform float uTime;
uniform float uSeed;
attribute float aT;
attribute float aIndex;
varying float vT;

void main() {
  vec3 p = position;
  float phase = uTime * 1.2 + aIndex * 1.7 + uSeed * 9.0;
  // Each strand trails and sways more towards its tip.
  p.x += sin(phase - aT * 4.0) * 0.18 * aT;
  p.z += cos(phase * 0.8 - aT * 3.0) * 0.18 * aT;
  vT = aT;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const tentacleFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uFlash;
uniform float uVisible;
varying float vT;

void main() {
  float a = (1.0 - vT) * (0.35 + uFlash * 1.6);
  gl_FragColor = vec4(uColor * a * uVisible, 1.0);
}
`;

type JellySpec = {
  depth: number;
  x: number;
  z: number;
  scale: number;
  color: string;
  seed: number;
};

/** Where they float. Mostly in the midnight zone, where bioluminescence rules. */
const JELLIES: readonly JellySpec[] = (() => {
  const rand = seededRandom(41);
  const depths = [1180, 1520, 1880, 2250, 2650, 3050, 3450, 3850];
  const colors = ["#5cf2e3", "#8fb8ff", "#5cf2e3", "#c49bff", "#5cf2e3", "#8fb8ff", "#5cf2e3", "#c49bff"];
  return depths.map((depth, i) => ({
    depth,
    x: (i % 2 === 0 ? -1 : 1) * (4 + rand() * 4),
    z: -11 - rand() * 9,
    scale: 0.4 + rand() * 0.55,
    color: colors[i],
    seed: rand(),
  }));
})();

function tentacleGeometry(seed: number) {
  const rand = seededRandom(Math.floor(seed * 1e6) + 3);
  const positions: number[] = [];
  const ts: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k < TENTACLES; k++) {
    const angle = (k / TENTACLES) * Math.PI * 2 + rand() * 0.3;
    const radius = 0.55 + rand() * 0.3;
    const length = 2.2 + rand() * 2.4;
    for (let s = 0; s < TENTACLE_SEGMENTS; s++) {
      const t = s / (TENTACLE_SEGMENTS - 1);
      positions.push(Math.cos(angle) * radius * (1 - t * 0.4), -t * length, Math.sin(angle) * radius * (1 - t * 0.4));
      ts.push(t);
      indices.push(k);
    }
  }
  // Line segments: pair consecutive points of each strand.
  const pairs: number[] = [];
  for (let k = 0; k < TENTACLES; k++) {
    for (let s = 0; s < TENTACLE_SEGMENTS - 1; s++) {
      const i = k * TENTACLE_SEGMENTS + s;
      pairs.push(i, i + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("aT", new THREE.Float32BufferAttribute(ts, 1));
  g.setAttribute("aIndex", new THREE.Float32BufferAttribute(indices, 1));
  g.setIndex(pairs);
  return g;
}

const projected = new THREE.Vector3();

function Jelly({ spec, bellGeometry }: { spec: JellySpec; bellGeometry: THREE.BufferGeometry }) {
  const group = useRef<THREE.Group>(null);
  const flash = useRef(0);
  const tentacles = useMemo(() => tentacleGeometry(spec.seed), [spec.seed]);

  const [bellMaterial, tentacleMaterial] = useMemo(() => {
    const shared = {
      uTime: { value: 0 },
      uSeed: { value: spec.seed },
      uColor: { value: new THREE.Color(spec.color) },
      uFlash: { value: 0 },
      uVisible: { value: 1 },
    };
    const common = {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    } as const;
    return [
      new THREE.ShaderMaterial({ vertexShader: bellVertex, fragmentShader: bellFragment, uniforms: shared, side: THREE.DoubleSide, ...common }),
      new THREE.ShaderMaterial({ vertexShader: tentacleVertex, fragmentShader: tentacleFragment, uniforms: shared, ...common }),
    ];
  }, [spec.seed, spec.color]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const u = bellMaterial.uniforms;
    u.uTime.value = t;

    // Slow drift, and a little lift on each pulse.
    const aspect = state.size.width / Math.max(1, state.size.height);
    // On a portrait screen the copy spans almost the whole width, so the jellyfish
    // keep to the side edges (partly cut by the frame) and shrink a little,
    // instead of floating behind the titles.
    const portrait = 1 - THREE.MathUtils.smoothstep(aspect, 0.8, 1.1);
    const cam = state.camera as THREE.PerspectiveCamera;
    const halfWidth = -spec.z * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * aspect;
    const edgeX = Math.sign(spec.x) * halfWidth * (0.92 + (spec.seed - 0.5) * 0.12);
    const x = THREE.MathUtils.lerp(spec.x, edgeX, portrait);
    g.scale.setScalar(spec.scale * (1 - 0.3 * portrait));
    g.position.set(
      x + Math.sin(t * 0.2 + spec.seed * 10) * 0.6 * (1 - 0.6 * portrait),
      worldY(spec.depth) + Math.sin(t * 1.5 + spec.seed * 6.28) * 0.08,
      spec.z,
    );
    g.rotation.z = Math.sin(t * 0.3 + spec.seed * 5) * 0.12;

    // Hidden when far from the camera (the world group moves, so compare world space).
    g.getWorldPosition(projected);
    const distance = projected.length();
    u.uVisible.value = 1 - THREE.MathUtils.smoothstep(distance, 14, 34);
    g.visible = u.uVisible.value > 0.002;
    if (!g.visible) return;

    // Light up when the torch passes over them.
    projected.project(state.camera);
    const dx = (projected.x - descent.torch.x) * aspect;
    const dy = projected.y - descent.torch.y;
    const touched = Math.hypot(dx, dy) < 0.28 * spec.scale + 0.12 ? 1 : 0;
    flash.current = THREE.MathUtils.damp(flash.current, touched, touched ? 6 : 1.2, Math.min(dt, 0.05));
    u.uFlash.value = flash.current;
  });

  return (
    <group ref={group}>
      <mesh geometry={bellGeometry} material={bellMaterial} />
      <lineSegments geometry={tentacles} material={tentacleMaterial} />
    </group>
  );
}

/** Procedural jellyfish: a pulsing translucent bell and swaying strands. */
export function Jellyfish() {
  const bellGeometry = useMemo(
    () => new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    [],
  );
  return (
    <>
      {JELLIES.map((spec) => (
        <Jelly key={spec.depth} spec={spec} bellGeometry={bellGeometry} />
      ))}
    </>
  );
}
