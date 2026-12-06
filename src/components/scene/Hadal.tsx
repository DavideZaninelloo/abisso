"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { worldY } from "@/lib/descent";
import { seededRandom } from "@/lib/random";

/** Where the hadal snailfish swims: its real range ends around 8,300 m. */
const SNAILFISH_DEPTH = 7400;
const SNAILFISH_LENGTH = 1.3;

/**
 * Outline of the snailfish seen from above, from snout (t = 0) to tail tip (t = 1):
 * a big soft head and a body that thins into a long tapering tail.
 */
function bodyRadius(t: number) {
  const head = Math.sin(Math.min(t / 0.28, 1) * Math.PI * 0.5);
  const tail = Math.pow(1 - t, 1.4);
  return 0.17 * Math.max(0.02, head * tail);
}

/**
 * Hadal snailfish: pale, gelatinous and half see-through, the deepest fish ever
 * filmed. Built from a lathe profile; the tail undulates in the vertex shader.
 */
function Snailfish() {
  const group = useRef<THREE.Group>(null);

  const [body, fin, material, finMaterial] = useMemo(() => {
    const steps = 40;
    const profile: THREE.Vector2[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      profile.push(new THREE.Vector2(bodyRadius(t), t * SNAILFISH_LENGTH));
    }
    // Lathe runs along Y; lay it along -X with the snout at the origin.
    const bodyGeometry = new THREE.LatheGeometry(profile, 24);
    bodyGeometry.rotateZ(Math.PI / 2);
    // Slightly flattened sideways, deeper than wide, like the real fish.
    bodyGeometry.scale(1, 1.15, 0.8);

    // One continuous fin fringe along the back and belly of the rear half.
    const shape = new THREE.Shape();
    const start = 0.38;
    shape.moveTo(-start * SNAILFISH_LENGTH, 0);
    for (let i = 0; i <= 20; i++) {
      const t = start + (1 - start) * (i / 20);
      shape.lineTo(-t * SNAILFISH_LENGTH, bodyRadius(t) * 1.15 + 0.07 * Math.sin((i / 20) * Math.PI) + 0.01);
    }
    for (let i = 20; i >= 0; i--) {
      const t = start + (1 - start) * (i / 20);
      shape.lineTo(-t * SNAILFISH_LENGTH, -(bodyRadius(t) * 1.15 + 0.06 * Math.sin((i / 20) * Math.PI) + 0.01));
    }
    const finGeometry = new THREE.ShapeGeometry(shape, 1);

    const swim = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uTime = { value: 0 };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          // A slow travelling wave, stronger towards the tail.
          float along = clamp(-position.x / ${SNAILFISH_LENGTH.toFixed(2)}, 0.0, 1.0);
          float sway = pow(along, 1.6) * 0.16;
          transformed.z += sin(along * 5.0 - uTime * 2.2) * sway;
          transformed.x += (cos(along * 5.0 - uTime * 2.2) - 1.0) * sway * 0.15;`,
        );
      return shader;
    };

    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: "#8f7470",
      roughness: 0.55,
      metalness: 0,
      transparent: true,
      opacity: 0.72,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: "#9c8580",
      roughness: 0.6,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const m of [bodyMaterial, finMat]) {
      m.onBeforeCompile = (shader) => {
        swim(shader);
        m.userData.shader = shader;
      };
    }
    return [bodyGeometry, finGeometry, bodyMaterial, finMat];
  }, []);

  useEffect(
    () => () => {
      body.dispose();
      fin.dispose();
      material.dispose();
      finMaterial.dispose();
    },
    [body, fin, material, finMaterial],
  );

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    for (const m of [material, finMaterial]) {
      const shader = m.userData.shader as THREE.WebGLProgramParametersWithUniforms | undefined;
      if (shader) shader.uniforms.uTime.value = t;
    }
    // Drifts slowly across the trench in a wide loop, nose first.
    const a = t * 0.07;
    const x = Math.cos(a) * 2.6;
    const z = -7.5 + Math.sin(a) * 1.6;
    g.position.set(x, worldY(SNAILFISH_DEPTH) + Math.sin(t * 0.4) * 0.25, z);
    // Tangent of the loop: the snout (local +X) points where it is heading.
    g.rotation.set(0, Math.atan2(-Math.cos(a) * 1.6, -Math.sin(a) * 2.6), Math.sin(t * 0.5) * 0.06);
  });

  return (
    <group ref={group}>
      <mesh geometry={body} material={material} />
      <mesh geometry={fin} material={finMaterial} />
      {/* Small dark eyes set high on the head. */}
      <mesh position={[-0.16, 0.045, 0.065]} scale={0.022}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#1a1414" roughness={0.2} />
      </mesh>
      <mesh position={[-0.16, 0.045, -0.065]} scale={0.022}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#1a1414" roughness={0.2} />
      </mesh>
    </group>
  );
}

type Ground = { heightAt: (x: number, z: number) => number };

type Hopper = { cx: number; cz: number; radius: number; speed: number; phase: number; size: number };

/**
 * Amphipods: the small pale crustaceans that really do swarm the bottom of the
 * Challenger Deep. A loose crowd scuttles over the sediment near the camera,
 * each one circling and hopping now and then.
 */
function Amphipods({ ground, x, lowPower }: { ground: Ground; x: number; lowPower: boolean }) {
  const count = lowPower ? 14 : 28;
  const mesh = useRef<THREE.InstancedMesh>(null);

  const [geometry, material, hoppers] = useMemo(() => {
    // Curled, segmented-looking body: a capsule bent into a shallow arc.
    const g = new THREE.CapsuleGeometry(0.018, 0.07, 3, 8).rotateZ(Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      pos.setY(i, pos.getY(i) - px * px * 3.2);
    }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: "#5f574d", roughness: 0.85 });
    const rand = seededRandom(131);
    const list: Hopper[] = Array.from({ length: count }, () => ({
      // Gathered in one crowd, as they gather on anything edible that sinks.
      cx: x + 0.9 + (rand() - 0.5) * 0.9,
      cz: -3.6 + (rand() - 0.5) * 0.9,
      radius: 0.03 + rand() * 0.2,
      speed: (0.3 + rand() * 0.9) * (rand() < 0.5 ? -1 : 1),
      phase: rand() * Math.PI * 2,
      size: 0.45 + rand() * 0.35,
    }));
    return [g, m, list];
  }, [count, x]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const matrix = useMemo(() => new THREE.Matrix4(), []);
  const position = useMemo(() => new THREE.Vector3(), []);
  const scale = useMemo(() => new THREE.Vector3(), []);
  const rotation = useMemo(() => new THREE.Quaternion(), []);
  const euler = useMemo(() => new THREE.Euler(), []);

  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const t = state.clock.elapsedTime;
    // A portrait screen frames a narrow strip: bring the crowd in to the middle.
    const aspect = state.size.width / Math.max(1, state.size.height);
    const portrait = 1 - THREE.MathUtils.smoothstep(aspect, 0.7, 1.1);
    const shift = -0.9 * portrait;
    const back = -1.6 * portrait;
    hoppers.forEach((h, i) => {
      const a = h.phase + t * h.speed;
      const px = h.cx + shift + Math.cos(a) * h.radius;
      const pz = h.cz + back + Math.sin(a) * h.radius;
      // Every few seconds a short hop off the sediment.
      const cycle = (t * 0.35 + h.phase) % 3;
      const hop = cycle < 0.5 ? Math.sin((cycle / 0.5) * Math.PI) * 0.12 : 0;
      position.set(px, ground.heightAt(px, pz) + 0.025 + hop, pz);
      euler.set(0, -a - Math.sign(h.speed) * Math.PI * 0.5, Math.sin(t * 9 + h.phase) * 0.15);
      rotation.setFromEuler(euler);
      scale.setScalar(h.size);
      m.setMatrixAt(i, matrix.compose(position, rotation, scale));
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, count]} frustumCulled={false} />;
}

/** Life in the trench: a snailfish on the way down, amphipods on the bottom. */
export function Hadal({ ground, trenchX, lowPower }: { ground: Ground; trenchX: number; lowPower: boolean }) {
  return (
    <>
      <group position={[trenchX, 0, 0]}>
        <Snailfish />
      </group>
      <Amphipods ground={ground} x={trenchX} lowPower={lowPower} />
    </>
  );
}
