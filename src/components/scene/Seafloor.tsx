"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { smoothstep, worldY } from "@/lib/descent";

/** Depth at which the camera meets the abyssal plain and drops into the trench. */
const PLAIN_DEPTH = 5200;
/** How far above the terrain the camera stays. */
const CLEARANCE = 1.5;
/** The trench runs beside the descent line, so the camera first sees open plain. */
const TRENCH_X = 11;
/** Terrain patch size, in scene units; centred on the descent line. */
const SIZE = 170;
const Z_OFFSET = -SIZE / 2 + 22;
/** Size of one tile of the sediment texture, in scene units. */
const TILE = 5;

/**
 * Sideways glide that carries the camera from above the plain to above the trench,
 * just before it would touch the bottom. Applied to the whole world group.
 */
export const trenchOffset = (depth: number) => smoothstep(4700, 5400, depth) * TRENCH_X;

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

/** The shape of the ground: plain, trench walls and trench floor. */
function makeTerrain() {
  const noise = new SimplexNoise({ random: mulberry(9) });
  const plain = worldY(PLAIN_DEPTH) - CLEARANCE;
  const bottom = worldY(10935) - CLEARANCE;
  const trenchDepth = plain - bottom;

  /** 0 on the plain, 1 on the trench floor. */
  const trenchAt = (x: number, z: number) => {
    const tx = x - TRENCH_X;
    const halfWidth = 4.6 + noise.noise(z * 0.05, 3.1) * 0.8;
    return 1 - THREE.MathUtils.smoothstep(Math.abs(tx), halfWidth * 0.75, halfWidth * 2.3);
  };

  const heightAt = (x: number, z: number) => {
    // Gentle undulation of the plain, plus fine sediment relief.
    let h = noise.noise(x * 0.035, z * 0.035) * 0.8 + noise.noise(x * 0.18, z * 0.18) * 0.25;
    // Trench: steep ragged walls around a narrow floor, wide enough that the
    // camera never brushes a wall on the way down.
    const tx = x - TRENCH_X;
    const wall = trenchAt(x, z);
    const ledge = wall * (1 - wall) * 4;
    const rough = noise.noise(tx * 0.3, z * 0.12) * 1.2 * ledge;
    // Rock strata: the walls step down in uneven terraces instead of a smooth ramp.
    const strata = Math.sin(Math.pow(wall, 1.6) * 38 + noise.noise(z * 0.08, 7.7) * 2) * 0.35 * ledge;
    h -= trenchDepth * Math.pow(wall, 1.6) - rough - strata;
    return plain + h;
  };

  return { heightAt, trenchAt, plain };
}

/**
 * Seamless sediment texture: soft mottling, fine grain, ripples left by currents
 * and the dark specks of tiny nodules. Returns a colour map and a bump map.
 */
function makeSedimentTextures(size: number) {
  const noise = new SimplexNoise({ random: mulberry(23) });
  const height = new Float32Array(size * size);
  const color = new Uint8Array(size * size * 4);
  const bump = new Uint8Array(size * size * 4);
  const TAU = Math.PI * 2;

  // Sampling 4D noise on a torus makes the tile wrap without seams.
  const torus = (u: number, v: number, freq: number, o: number) => {
    const r = freq / TAU;
    return noise.noise4d(
      Math.cos(u * TAU) * r + o,
      Math.sin(u * TAU) * r + o,
      Math.cos(v * TAU) * r - o,
      Math.sin(v * TAU) * r - o,
    );
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const mottle = torus(u, v, 2, 0) * 0.5 + torus(u, v, 5, 3) * 0.3;
      const grain = torus(u, v, 24, 9) * 0.5 + torus(u, v, 60, 17) * 0.3;
      // Ripple marks: soft crests, bent by low-frequency noise.
      const ripple = Math.sin((v + torus(u, v, 3, 31) * 0.05) * TAU * 7) * 0.5 + 0.5;
      const speck = Math.max(0, torus(u, v, 40, 47) - 0.55) * 4;
      const h = mottle * 0.4 + grain * 0.25 + ripple * 0.35 - speck * 0.6;
      height[y * size + x] = h;

      // Pale grey-beige sediment, darker in patches and where the specks lie.
      const tone = THREE.MathUtils.clamp(0.62 + mottle * 0.16 + grain * 0.06 - speck * 0.45, 0.08, 1);
      const i = (y * size + x) * 4;
      color[i] = Math.round(255 * tone * 0.93);
      color[i + 1] = Math.round(255 * tone * 0.9);
      color[i + 2] = Math.round(255 * tone * 0.82);
      color[i + 3] = 255;
      const b = Math.round(THREE.MathUtils.clamp(0.5 + h * 0.5, 0, 1) * 255);
      bump[i] = b;
      bump[i + 1] = b;
      bump[i + 2] = b;
      bump[i + 3] = 255;
    }
  }

  const setup = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(SIZE / TILE, SIZE / TILE);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: setup(color, true), bumpMap: setup(bump, false) };
}

/**
 * Triplanar texturing: the sediment texture is projected along all three axes and
 * blended by the surface normal, so the steep trench walls get undistorted rock
 * texture instead of the plane's UVs stretched into vertical streaks. The bump is
 * also triplanar, with a finer second layer, and a coarse layer modulates the
 * colour so the tile never visibly repeats.
 */
function applyTriplanar(shader: THREE.WebGLProgramParametersWithUniforms, lowPower: boolean) {
  shader.uniforms.uTile = { value: TILE };
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;",
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;",
    );

  const helpers = /* glsl */ `
uniform float uTile;
varying vec3 vObjPos;
varying vec3 vObjNormal;
vec3 triWeights() {
  vec3 w = pow(abs(normalize(vObjNormal)), vec3(4.0));
  return w / (w.x + w.y + w.z);
}
vec4 triSample(sampler2D tex, float scale) {
  vec3 w = triWeights();
  vec3 p = vObjPos / scale;
  return texture2D(tex, p.zy) * w.x + texture2D(tex, p.xz) * w.y + texture2D(tex, p.xy + 0.37) * w.z;
}
`;
  const detail = lowPower ? "" : "h += 0.4 * triSample(bumpMap, uTile * 0.27).r;";
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${helpers}`)
    .replace(
      "#include <map_fragment>",
      /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = triSample(map, uTile);
  // Coarse layer: broad light and dark patches that break up the repetition.
  float macro = triSample(map, uTile * 5.3).r;
  sampledDiffuseColor.rgb *= 0.7 + macro * 0.75;
  diffuseColor *= sampledDiffuseColor;
#endif
`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      /* glsl */ `
#ifdef USE_BUMPMAP
  float h = triSample(bumpMap, uTile).r;
  ${detail}
  vec2 dHdxy = vec2(dFdx(h), dFdy(h)) * bumpScale;
  normal = perturbNormalArb(-vViewPosition, normal, dHdxy, faceDirection);
#endif
`,
    );
}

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

    // Vertex colours: pale sediment on the flats, dark bare rock on the steep
    // walls, and broad patches so the texture never reads as a repeating tile.
    const normals = g.attributes.normal as THREE.BufferAttribute;
    const patches = new SimplexNoise({ random: mulberry(5) });
    const colors = new Float32Array(pos.count * 3);
    const sediment = new THREE.Color("#b3aa98");
    const rock = new THREE.Color("#6a645b");
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const steep = THREE.MathUtils.smoothstep(1 - normals.getY(i), 0.18, 0.55);
      const patch = patches.noise(x * 0.06, z * 0.06) * 0.5 + patches.noise(x * 0.2, z * 0.2) * 0.2;
      c.copy(sediment).lerp(rock, steep).multiplyScalar(0.85 + patch * 0.22);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [lowPower, terrain]);

  const material = useMemo(() => {
    const { map, bumpMap } = makeSedimentTextures(lowPower ? 256 : 512);
    const m = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 1.4,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0,
    });
    m.onBeforeCompile = (shader) => applyTriplanar(shader, lowPower);
    m.customProgramCacheKey = () => `seafloor-triplanar-${lowPower ? 1 : 0}`;
    return m;
  }, [lowPower]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.map?.dispose();
      material.bumpMap?.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return (
    <>
      <mesh geometry={geometry} material={material} />
      <Nodules terrain={terrain} lowPower={lowPower} />
    </>
  );
}

type Terrain = ReturnType<typeof makeTerrain>;

/**
 * What lies on the ground: fields of dark manganese nodules on the plain,
 * fallen boulders along the trench walls, and a few pale sea cucumbers,
 * as in the ROV photograph of the abyssal plain.
 */
function Nodules({ terrain, lowPower }: { terrain: Terrain; lowPower: boolean }) {
  const [nodules, boulders, cucumbers] = useMemo(() => {
    const rand = mulberry(71);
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
        p.set(at.x, terrain.heightAt(at.x, at.z) - at.sink, at.z);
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
      const noise = new SimplexNoise({ random: mulberry(seed) });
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
        if (terrain.trenchAt(x, z) > 0.12) return null;
        const r = 0.05 + Math.pow(rand(), 2.5) * 0.2;
        return { x, z, scale: [r, r * 0.65, r * 1.1], sink: r * 0.3 };
      },
      (r) => 0.55 + r * 0.6,
    );

    const bouldersMesh = new THREE.InstancedMesh(
      lumpy(3, 0.32, 13),
      new THREE.MeshStandardMaterial({ color: "#2f2b27", roughness: 1 }),
      lowPower ? 120 : 260,
    );
    place(
      bouldersMesh,
      bouldersMesh.count,
      () => {
        const x = TRENCH_X + (rand() - 0.5) * 22;
        const z = -45 + rand() * 52;
        const wall = terrain.trenchAt(x, z);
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
        if (terrain.trenchAt(x, z) > 0.05) return null;
        const r = 0.8 + rand() * 0.6;
        return { x, z, scale: [r, r * 0.8, r], sink: 0.02 };
      },
      (r) => 0.75 + r * 0.4,
    );

    return [nodulesMesh, bouldersMesh, cucumbersMesh];
  }, [terrain, lowPower]);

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
