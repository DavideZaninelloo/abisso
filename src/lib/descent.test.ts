import { describe, expect, it } from "vitest";
import {
  MAX_DEPTH,
  PALETTE,
  ZONES,
  depthToProgress,
  pressureAtm,
  progressToDepth,
  sunlightPct,
  temperatureC,
  worldY,
  zoneAt,
} from "./descent";

const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe("progressToDepth", () => {
  it("starts at the surface and ends on the bottom", () => {
    expect(progressToDepth(0)).toBe(0);
    expect(progressToDepth(1)).toBe(MAX_DEPTH);
  });

  it("clamps progress outside 0..1", () => {
    expect(progressToDepth(-0.5)).toBe(0);
    expect(progressToDepth(1.5)).toBe(MAX_DEPTH);
  });

  it("never goes back up while scrolling down", () => {
    let last = -1;
    for (const p of steps(1000)) {
      const d = progressToDepth(p);
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
  });

  it("moves from the very first scroll, so scene and copy stay in sync", () => {
    expect(progressToDepth(0.001)).toBeGreaterThan(0);
  });

  it("hits the zone boundaries at their keyframes", () => {
    expect(progressToDepth(0.2)).toBeCloseTo(200);
    expect(progressToDepth(0.38)).toBeCloseTo(1000);
    expect(progressToDepth(0.58)).toBeCloseTo(4000);
  });
});

describe("depthToProgress", () => {
  it("inverts progressToDepth wherever the descent is moving", () => {
    for (const p of steps(200).filter((p) => p < 0.94)) {
      expect(depthToProgress(progressToDepth(p))).toBeCloseTo(p, 6);
    }
  });

  it("returns the first progress that reaches the bottom", () => {
    expect(depthToProgress(MAX_DEPTH)).toBeCloseTo(0.94);
  });

  it("maps deeper points lower in the world", () => {
    expect(worldY(0)).toBeCloseTo(0);
    expect(worldY(1000)).toBeLessThan(worldY(200));
  });
});

describe("zones", () => {
  it("tile the water column without gaps or overlaps", () => {
    expect(ZONES[0].from).toBe(0);
    expect(ZONES[ZONES.length - 1].to).toBe(MAX_DEPTH);
    for (let i = 1; i < ZONES.length; i++) expect(ZONES[i].from).toBe(ZONES[i - 1].to);
  });

  it("names the zone at a given depth", () => {
    expect(zoneAt(0).id).toBe("epi");
    expect(zoneAt(199).id).toBe("epi");
    expect(zoneAt(200).id).toBe("meso");
    expect(zoneAt(MAX_DEPTH).id).toBe("adale");
  });

  it("has a palette that spans the whole descent in order", () => {
    const stops = PALETTE.map(([d]) => d);
    expect(stops[0]).toBe(0);
    expect(stops[stops.length - 1]).toBe(MAX_DEPTH);
    expect([...stops].sort((a, b) => a - b)).toEqual(stops);
    expect(PALETTE.every(([, hex]) => /^#[0-9a-f]{6}$/.test(hex))).toBe(true);
  });
});

describe("HUD readings", () => {
  it("adds about one atmosphere every 10 m", () => {
    expect(pressureAtm(0)).toBe(1);
    expect(pressureAtm(8300)).toBeCloseTo(831);
  });

  it("leaves about 1% of sunlight at 200 m and none in the midnight zone", () => {
    expect(sunlightPct(0)).toBe(100);
    expect(sunlightPct(200)).toBeCloseTo(1, 0);
    expect(sunlightPct(1000)).toBeLessThan(0.001);
  });

  it("cools with depth and stays above freezing", () => {
    let last = Infinity;
    for (const d of [0, 100, 200, 500, 1000, 4000, MAX_DEPTH]) {
      const t = temperatureC(d);
      expect(t).toBeLessThanOrEqual(last);
      expect(t).toBeGreaterThan(0);
      last = t;
    }
  });
});
