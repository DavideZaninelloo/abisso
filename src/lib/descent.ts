/**
 * The descent model: everything on the page is driven by one value, the depth in metres.
 * Scroll progress (0..1) maps to depth through non-linear keyframes, so zones with more
 * content get more scroll distance.
 */

export const MAX_DEPTH = 10935;

/** Total scroll length of the page, in viewport heights. */
export const PAGE_LENGTH_VH = 1000;

/**
 * Scene units per unit of scroll progress. Objects that live at a fixed depth
 * (jellyfish, the seafloor) are placed in this space, so they pass the camera
 * at the same pace as the scroll.
 */
export const WORLD_SCALE = 140;

/** Vertical position of a depth in the world group (deeper is lower). */
export const worldY = (depth: number) => -depthToProgress(depth) * WORLD_SCALE;

type Key = readonly [progress: number, depth: number];

// The descent starts on the very first scroll, so the scene and the copy always
// move together; only the very end holds still, on the seafloor.
const KEYS: readonly Key[] = [
  [0, 0],
  [0.2, 200],
  [0.38, 1000],
  [0.58, 4000],
  [0.8, 6000],
  [0.94, MAX_DEPTH],
  [1, MAX_DEPTH],
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function progressToDepth(progress: number): number {
  const p = clamp01(progress);
  for (let i = 1; i < KEYS.length; i++) {
    const [p1, d1] = KEYS[i];
    const [p0, d0] = KEYS[i - 1];
    if (p <= p1) {
      const t = p1 === p0 ? 1 : (p - p0) / (p1 - p0);
      return d0 + (d1 - d0) * t;
    }
  }
  return MAX_DEPTH;
}

/** Inverse mapping: the first scroll progress that reaches a given depth. */
export function depthToProgress(depth: number): number {
  if (depth <= KEYS[0][1]) return KEYS[0][0];
  for (let i = 1; i < KEYS.length; i++) {
    const [p1, d1] = KEYS[i];
    const [p0, d0] = KEYS[i - 1];
    if (depth <= d1 && d1 > d0) {
      const t = (depth - d0) / (d1 - d0);
      return p0 + (p1 - p0) * clamp01(t);
    }
  }
  return 1;
}

export type Zone = {
  id: string;
  name: string;
  label: string;
  from: number;
  to: number;
};

export const ZONES: readonly Zone[] = [
  { id: "epi", name: "Epipelagica", label: "Zona della luce", from: 0, to: 200 },
  { id: "meso", name: "Mesopelagica", label: "Zona del crepuscolo", from: 200, to: 1000 },
  { id: "bati", name: "Batipelagica", label: "Zona della mezzanotte", from: 1000, to: 4000 },
  { id: "abisso", name: "Abissale", label: "Pianura abissale", from: 4000, to: 6000 },
  { id: "adale", name: "Adale", label: "Fosse oceaniche", from: 6000, to: MAX_DEPTH },
];

export function zoneAt(depth: number): Zone {
  return ZONES.find((z) => depth < z.to) ?? ZONES[ZONES.length - 1];
}

/** Background / fog palette, by depth. Hex values from the art direction doc. */
export const PALETTE: readonly (readonly [depth: number, hex: string])[] = [
  [0, "#1e6f8c"],
  [200, "#0b3a55"],
  [1000, "#061826"],
  [4000, "#020509"],
  [MAX_DEPTH, "#010205"],
];

/** Pressure in atmospheres: about 1 atm at the surface plus 1 atm every 10 m. */
export const pressureAtm = (depth: number) => 1 + depth / 10;

/** Indicative water temperature in °C (open ocean, mid latitudes). */
const TEMPERATURE: readonly Key[] = [
  [0, 20],
  [200, 14],
  [1000, 4],
  [4000, 2],
  [MAX_DEPTH, 1.5],
];

export function temperatureC(depth: number): number {
  for (let i = 1; i < TEMPERATURE.length; i++) {
    const [d1, t1] = TEMPERATURE[i];
    const [d0, t0] = TEMPERATURE[i - 1];
    if (depth <= d1) return t0 + (t1 - t0) * clamp01((depth - d0) / (d1 - d0));
  }
  return TEMPERATURE[TEMPERATURE.length - 1][1];
}

/** Residual sunlight in %, about 1% at 200 m (end of the euphotic zone). */
export const sunlightPct = (depth: number) => 100 * Math.exp(-depth * 0.023);

export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
