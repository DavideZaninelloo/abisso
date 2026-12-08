"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { descent } from "@/lib/descent-state";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { smoothstep, worldY } from "@/lib/descent";
import { SedimentCloud } from "./SedimentCloud";
import { Hadal } from "./Hadal";

/** Depth at which the camera meets the abyssal plain and drops into the trench. */
const PLAIN_DEPTH = 5200;
/** How far above the terrain the camera stays. */
const CLEARANCE = 1.5;
/** The trench runs beside the descent line, so the camera first sees open plain. */
const TRENCH_X = 11;
/** Terrain patch size, in scene units; centred on the descent line. */
const SIZE = 170;
const Z_OFFSET = -SIZE / 2 + 22;
/** Size of one tile of the photo textures, in scene units. */
const SEDIMENT_TILE = 4;
const ROCK_TILE = 7;
/** Above this depth the floor is far below the fog: none of it is drawn. */
const FLOOR_FROM = 3400;

/**
 * Photo-scanned materials from ambientCG (CC0): Ground054, a pitted fine sediment
 * that reads like burrowed abyssal ooze, and Rock058 for the trench walls.
 * `*-color` has the ambient occlusion baked in; `*-data` packs height (R),
 * occlusion (G) and roughness (B). Prepared with ffmpeg, see docs/asset-pipeline.md.
 */
const TEXTURES = {
  sedimentColor: "/media/seafloor/sediment-color.webp",
  sedimentData: "/media/seafloor/sediment-data.webp",
  rockColor: "/media/seafloor/rock-color.webp",
  rockData: "/media/seafloor/rock-data.webp",
} as const;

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
 * Triplanar texturing: each texture is projected along the three axes and blended
 * by the surface normal, so the steep trench walls get undistorted rock instead
 * of the plane's UVs stretched into streaks. Sediment covers the flats, rock the
 * slopes; a coarse layer breaks up the repetition; the height channel drives a
 * screen-space bump, with a finer second layer up close.
 */
function applyTriplanar(
  shader: THREE.WebGLProgramParametersWithUniforms,
  textures: Record<keyof typeof TEXTURES, THREE.Texture>,
  lowPower: boolean,
) {
  shader.uniforms.tSedimentColor = { value: textures.sedimentColor };
  shader.uniforms.tSedimentData = { value: textures.sedimentData };
  shader.uniforms.tRockColor = { value: textures.rockColor };
  shader.uniforms.tRockData = { value: textures.rockData };
  shader.uniforms.uBump = { value: 0.8 };

  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjNormal;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjPos = position;\nvObjNormal = normal;");

  const helpers = /* glsl */ `
uniform sampler2D tSedimentColor;
uniform sampler2D tSedimentData;
uniform sampler2D tRockColor;
uniform sampler2D tRockData;
uniform float uBump;
varying vec3 vObjPos;
varying vec3 vObjNormal;
// Set once per fragment before any sampling: projection weights and screen-space
// derivatives of the position, so samples can be skipped inside branches
// without breaking mipmap selection.
vec3 sfW;
vec3 sfDx;
vec3 sfDy;
void sfSetup() {
  vec3 w = pow(abs(normalize(vObjNormal)), vec3(4.0));
  sfW = w / (w.x + w.y + w.z);
  sfDx = dFdx(vObjPos);
  sfDy = dFdy(vObjPos);
}
vec4 triSample(sampler2D tex, float tile) {
  vec3 p = vObjPos / tile;
  vec3 dx = sfDx / tile;
  vec3 dy = sfDy / tile;
  vec4 c = vec4(0.0);
  float s = 0.0;
  // Most of the ground faces up: the side projections are often negligible.
  if (sfW.x > 0.02) { c += textureGrad(tex, p.zy, dx.zy, dy.zy) * sfW.x; s += sfW.x; }
  if (sfW.y > 0.02) { c += textureGrad(tex, p.xz, dx.xz, dy.xz) * sfW.y; s += sfW.y; }
  if (sfW.z > 0.02) { c += textureGrad(tex, p.xy + 0.37, dx.xy, dy.xy) * sfW.z; s += sfW.z; }
  return c / max(s, 1e-4);
}
vec3 sfPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}
`;
  const sediment = SEDIMENT_TILE.toFixed(2);
  const rock = ROCK_TILE.toFixed(2);
  const detail = lowPower
    ? ""
    : `float sfDetail = triSample(tSedimentData, ${sediment} * 0.29).r;
  if (sfRock > 0.001) sfDetail = mix(sfDetail, triSample(tRockData, ${rock} * 0.31).r, sfRock);
  sfHeight += 0.35 * sfDetail;`;

  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${helpers}`)
    .replace(
      "#include <map_fragment>",
      /* glsl */ `
  sfSetup();
  // Rock where the ground is steep, sediment on the flats, with a ragged edge.
  float sfSlope = abs(normalize(vObjNormal).y);
  vec4 sfSedData = triSample(tSedimentData, ${sediment});
  float sfRock = 1.0 - smoothstep(0.5, 0.8, sfSlope + (sfSedData.r - 0.5) * 0.25);
  vec4 sfColor = triSample(tSedimentColor, ${sediment});
  float sfHeight = sfSedData.r;
  float sfRoughness = sfSedData.b;
  // The rock textures are read only where there is rock.
  if (sfRock > 0.001) {
    vec4 sfRockData = triSample(tRockData, ${rock});
    sfColor = mix(sfColor, triSample(tRockColor, ${rock}), sfRock);
    sfHeight = mix(sfHeight, sfRockData.r, sfRock);
    sfRoughness = mix(sfRoughness, sfRockData.b, sfRock);
  }
  // Coarse layer: broad light and dark patches that hide the tiling. Seen from
  // above only, so a single flat projection is enough.
  vec2 sfMacroUv = vObjPos.xz / (${sediment} * 6.1);
  float sfMacro = dot(textureGrad(tSedimentColor, sfMacroUv, sfDx.xz / (${sediment} * 6.1), sfDy.xz / (${sediment} * 6.1)).rgb, vec3(0.333));
  sfColor.rgb *= 0.65 + sfMacro * 0.9;
  diffuseColor *= sfColor;
`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      "float roughnessFactor = roughness * mix(0.8, 1.0, sfRoughness);",
    )
    .replace(
      "#include <normal_fragment_maps>",
      /* glsl */ `
  ${detail}
  // The relief fades with distance: far away the texels are smaller than a pixel
  // and the bump would only add shimmering stripes.
  float sfNear = 1.0 - smoothstep(2.5, 8.0, length(vViewPosition));
  normal = sfPerturb(-vViewPosition, normal, vec2(dFdx(sfHeight), dFdy(sfHeight)) * uBump * sfNear, faceDirection);
`,
    );
}

function loadTextures() {
  const loader = new THREE.TextureLoader();
  const load = (url: string, srgb: boolean) => {
    const t = loader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    sedimentColor: load(TEXTURES.sedimentColor, true),
    sedimentData: load(TEXTURES.sedimentData, false),
    rockColor: load(TEXTURES.rockColor, true),
    rockData: load(TEXTURES.rockData, false),
  };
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

    // Vertex colours only shade: broad brighter and darker patches across the
    // ground. The colour itself comes from the textures.
    const patches = new SimplexNoise({ random: mulberry(5) });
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
      <Nodules terrain={terrain} lowPower={lowPower} />
      <SedimentCloud ground={terrain} trenchX={TRENCH_X} lowPower={lowPower} />
      <Hadal ground={terrain} trenchX={TRENCH_X} lowPower={lowPower} />
    </group>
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
