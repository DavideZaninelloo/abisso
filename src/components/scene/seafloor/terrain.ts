import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { MAX_DEPTH, smoothstep, worldY } from "@/lib/descent";
import { mulberry32 } from "@/lib/random";

/** Depth at which the camera meets the abyssal plain and drops into the trench. */
export const PLAIN_DEPTH = 5200;
/** How far above the terrain the camera stays. */
export const CLEARANCE = 1.5;
/** The trench runs beside the descent line, so the camera first sees open plain. */
export const TRENCH_X = 11;
/** Terrain patch size, in scene units; centred on the descent line. */
export const SIZE = 170;
export const Z_OFFSET = -SIZE / 2 + 22;
/** Above this depth the floor is far below the fog: none of it is drawn. */
export const FLOOR_FROM = 3400;

/**
 * Sideways glide that carries the camera from above the plain to above the trench,
 * just before it would touch the bottom. Applied to the whole world group.
 */
export const trenchOffset = (depth: number) => smoothstep(4700, 5400, depth) * TRENCH_X;

/** What objects placed on the ground need to know about it. */
export type Ground = {
  /** Height of the ground at (x, z), in world units. */
  heightAt: (x: number, z: number) => number;
  /** 0 on the open plain, 1 on the trench floor, in between on the walls. */
  trenchAt: (x: number, z: number) => number;
};

export type Terrain = Ground & { plain: number; bottom: number };

/**
 * The shape of the ground: a gently undulating plain with a trench cut through it
 * along the view direction. Seeded, so it is identical on every visit.
 */
export function makeTerrain(): Terrain {
  const noise = new SimplexNoise({ random: mulberry32(9) });
  const plain = worldY(PLAIN_DEPTH) - CLEARANCE;
  const bottom = worldY(MAX_DEPTH) - CLEARANCE;
  const trenchDepth = plain - bottom;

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

  return { heightAt, trenchAt, plain, bottom };
}
