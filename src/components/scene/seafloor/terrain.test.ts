import { describe, expect, it } from "vitest";
import { MAX_DEPTH, worldY } from "@/lib/descent";
import { CLEARANCE, TRENCH_X, makeTerrain, trenchOffset } from "./terrain";

describe("terrain", () => {
  const terrain = makeTerrain();

  it("is identical on every build", () => {
    const again = makeTerrain();
    for (const [x, z] of [[0, 0], [TRENCH_X, -20], [-12, 5]]) {
      expect(again.heightAt(x, z)).toBe(terrain.heightAt(x, z));
    }
  });

  it("leaves the camera clearance above the bottom of the trench", () => {
    expect(terrain.bottom).toBeCloseTo(worldY(MAX_DEPTH) - CLEARANCE);
    for (let z = -40; z <= 0; z += 5) {
      const floor = terrain.heightAt(TRENCH_X, z);
      expect(floor).toBeLessThan(worldY(MAX_DEPTH));
      expect(floor).toBeGreaterThan(terrain.bottom - 2);
    }
  });

  it("keeps the open plain near plain level, well above the trench", () => {
    for (let z = -40; z <= 0; z += 5) {
      expect(terrain.trenchAt(-8, z)).toBeLessThan(0.01);
      expect(Math.abs(terrain.heightAt(-8, z) - terrain.plain)).toBeLessThan(1.5);
    }
  });

  it("glides the camera over the trench before it reaches the plain", () => {
    expect(trenchOffset(4000)).toBe(0);
    expect(trenchOffset(5400)).toBeCloseTo(TRENCH_X);
    expect(trenchOffset(MAX_DEPTH)).toBeCloseTo(TRENCH_X);
  });
});
