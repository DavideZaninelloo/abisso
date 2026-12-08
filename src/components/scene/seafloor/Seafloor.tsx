"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { descent } from "@/lib/descent-state";
import { mulberry32 } from "@/lib/random";
import { FLOOR_FROM, SIZE, TRENCH_X, Z_OFFSET, makeTerrain } from "./terrain";
import { applyTriplanar, loadTextures } from "./triplanar";
import { GroundObjects } from "./GroundObjects";
import { SedimentCloud } from "./SedimentCloud";
import { Hadal } from "./Hadal";

/**
 * The abyssal plain with a trench cut through it along the view direction.
 * The camera comes down onto the plain, then sinks between the trench walls down
 * to Challenger Deep: one continuous piece of terrain, lit only by the torch.
 */
export function Seafloor({ lowPower }: { lowPower: boolean }) {
  const terrain = useMemo(() => makeTerrain(), []);

  const geometry = useMemo(() => {
    const segments = lowPower ? 140 : 240;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, segments, segments);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, Z_OFFSET);

    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrain.heightAt(pos.getX(i), pos.getZ(i)));
    }
    g.computeVertexNormals();

    // Vertex colours only shade: broad brighter and darker patches across the
    // ground. The colour itself comes from the textures.
    const patches = new SimplexNoise({ random: mulberry32(5) });
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const v = 0.9 + patches.noise(x * 0.06, z * 0.06) * 0.12 + patches.noise(x * 0.2, z * 0.2) * 0.05;
      colors.set([v, v, v], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [lowPower, terrain]);

  const material = useMemo(() => {
    const textures = loadTextures();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (shader) => applyTriplanar(shader, textures, lowPower);
    m.customProgramCacheKey = () => `seafloor-photo-${lowPower ? 1 : 0}`;
    m.userData.textures = textures;
    return m;
  }, [lowPower]);

  useEffect(
    () => () => {
      geometry.dispose();
      const textures = material.userData.textures as Record<string, THREE.Texture>;
      Object.values(textures).forEach((t) => t.dispose());
      material.dispose();
    },
    [geometry, material],
  );

  // The floor and everything on it only exist for the last part of the descent.
  // Drawn for the first frames anyway (under the intro curtain), so shaders and
  // textures are ready before it is needed and nothing compiles mid-scroll.
  const group = useRef<THREE.Group>(null);
  const warmup = useRef(0);
  useFrame(() => {
    if (!group.current) return;
    warmup.current++;
    group.current.visible = warmup.current < 4 || descent.smoothDepth > FLOOR_FROM;
  });

  return (
    <group ref={group}>
      <mesh geometry={geometry} material={material} />
      <GroundObjects ground={terrain} lowPower={lowPower} />
      <SedimentCloud ground={terrain} trenchX={TRENCH_X} lowPower={lowPower} />
      <Hadal ground={terrain} trenchX={TRENCH_X} lowPower={lowPower} />
    </group>
  );
}
