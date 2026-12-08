"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "@/lib/random";
import { TRENCH_X, type Ground } from "./terrain";

/**
 * What lies on the ground: fields of dark manganese nodules on the plain,
 * fallen boulders along the trench walls, and a few pale sea cucumbers,
 * as in the ROV photograph of the abyssal plain.
 */
export function GroundObjects({ ground, lowPower }: { ground: Ground; lowPower: boolean }) {
  const [nodules, boulders, cucumbers] = useMemo(() => {
    const rand = mulberry32(71);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const tint = new THREE.Color();

    const place = (
      mesh: THREE.InstancedMesh,
      count: number,
      pick: () => { x: number; z: number; scale: [number, number, number]; sink: number } | null,
      shade: (r: number) => number,
    ) => {
      let n = 0;
      for (let tries = 0; n < count && tries < count * 20; tries++) {
        const at = pick();
        if (!at) continue;
        p.set(at.x, ground.heightAt(at.x, at.z) - at.sink, at.z);
        e.set(rand() * 0.4 - 0.2, rand() * Math.PI * 2, rand() * 0.4 - 0.2);
        q.setFromEuler(e);
        s.set(...at.scale);
        mesh.setMatrixAt(n, m.compose(p, q, s));
        mesh.setColorAt(n, tint.setScalar(shade(rand())));
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      return mesh;
    };

    // Lumpy pebbles: a low-poly sphere with its vertices pushed in and out.
    const lumpy = (detail: number, amount: number, seed: number) => {
      // Welded, so the normals are smoothed across faces instead of faceted.
      const base = new THREE.IcosahedronGeometry(1, detail);
      base.deleteAttribute("normal");
      base.deleteAttribute("uv");
      const g = mergeVertices(base);
      base.dispose();
      const noise = new SimplexNoise({ random: mulberry32(seed) });
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i);
        p.multiplyScalar(1 + noise.noise3d(p.x * 1.7, p.y * 1.7, p.z * 1.7) * amount);
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      g.computeVertexNormals();
      return g;
    };

    const nodulesMesh = new THREE.InstancedMesh(
      lumpy(1, 0.28, 3),
      new THREE.MeshStandardMaterial({ color: "#3a332c", roughness: 0.7, metalness: 0.15 }),
      lowPower ? 700 : 1800,
    );
    place(
      nodulesMesh,
      nodulesMesh.count,
      () => {
        const x = -16 + rand() * 40;
        const z = -48 + rand() * 58;
        if (ground.trenchAt(x, z) > 0.12) return null;
        const r = 0.05 + Math.pow(rand(), 2.5) * 0.2;
        return { x, z, scale: [r, r * 0.65, r * 1.1], sink: r * 0.3 };
      },
      (r) => 0.55 + r * 0.6,
    );

    const bouldersMesh = new THREE.InstancedMesh(
      lumpy(2, 0.2, 13),
      new THREE.MeshStandardMaterial({ color: "#2f2b27", roughness: 1 }),
      lowPower ? 120 : 260,
    );
    place(
      bouldersMesh,
      bouldersMesh.count,
      () => {
        const x = TRENCH_X + (rand() - 0.5) * 22;
        const z = -45 + rand() * 52;
        const wall = ground.trenchAt(x, z);
        if (wall < 0.15) return null;
        // Bigger blocks on the ledges, smaller rubble on the trench floor.
        const r = wall > 0.92 ? 0.06 + Math.pow(rand(), 2) * 0.22 : 0.2 + Math.pow(rand(), 2) * 0.8;
        return { x, z, scale: [r * 1.3, r * 0.8, r], sink: r * 0.35 };
      },
      (r) => 0.5 + r * 0.5,
    );

    const cucumbersMesh = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.085, 0.2, 4, 10).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: "#6b5d63", roughness: 0.6 }),
      lowPower ? 18 : 40,
    );
    place(
      cucumbersMesh,
      cucumbersMesh.count,
      () => {
        const x = -10 + rand() * 26;
        const z = -32 + rand() * 38;
        if (ground.trenchAt(x, z) > 0.05) return null;
        const r = 0.8 + rand() * 0.6;
        return { x, z, scale: [r, r * 0.8, r], sink: 0.02 };
      },
      (r) => 0.75 + r * 0.4,
    );

    return [nodulesMesh, bouldersMesh, cucumbersMesh];
  }, [ground, lowPower]);

  useEffect(
    () => () => {
      for (const mesh of [nodules, boulders, cucumbers]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.dispose();
      }
    },
    [nodules, boulders, cucumbers],
  );

  return (
    <>
      <primitive object={nodules} />
      <primitive object={boulders} />
      <primitive object={cucumbers} />
    </>
  );
}
