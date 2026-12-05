"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { worldY } from "@/lib/descent";

/** Depth at which the camera meets the abyssal plain and drops into the trench. */
const PLAIN_DEPTH = 5200;
/** How far above the terrain the camera stays. */
const CLEARANCE = 1.5;

/**
 * The abyssal plain with a trench cut through it along the view direction.
 * The camera comes down onto the plain, then sinks between the trench walls down
 * to Challenger Deep: one continuous piece of terrain, lit only by the torch.
 */
export function Seafloor({ lowPower }: { lowPower: boolean }) {
  const geometry = useMemo(() => {
    const plain = worldY(PLAIN_DEPTH) - CLEARANCE;
    const bottom = worldY(10935) - CLEARANCE;
    const trenchDepth = plain - bottom;

    const size = 170;
    const segments = lowPower ? 110 : 200;
    const g = new THREE.PlaneGeometry(size, size, segments, segments);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -size / 2 + 22);

    const noise = new SimplexNoise({ random: mulberry(9) });
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Gentle undulation of the plain, plus fine sediment texture.
      let h = noise.noise(x * 0.035, z * 0.035) * 1.4 + noise.noise(x * 0.18, z * 0.18) * 0.25;
      // Trench: steep ragged walls around a narrow flat floor, wide enough that the
      // camera never brushes a wall on the way down.
      const halfWidth = 4.6 + noise.noise(z * 0.05, 3.1) * 0.8;
      const wall = 1 - THREE.MathUtils.smoothstep(Math.abs(x), halfWidth * 0.75, halfWidth * 2.3);
      const rough = noise.noise(x * 0.3, z * 0.12) * 1.2 * wall * (1 - wall) * 4;
      h -= trenchDepth * Math.pow(wall, 1.6) - rough;
      pos.setY(i, plain + h);
    }
    g.computeVertexNormals();
    return g;
  }, [lowPower]);

  return (
    <mesh geometry={geometry} receiveShadow={false}>
      <meshStandardMaterial color="#6a604e" roughness={1} metalness={0} flatShading />
    </mesh>
  );
}

/** Small seeded PRNG so the terrain is the same on every visit. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
