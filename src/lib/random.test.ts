import { describe, expect, it } from "vitest";
import { mulberry32, seededRandom } from "./random";

describe.each([
  ["seededRandom", seededRandom],
  ["mulberry32", mulberry32],
])("%s", (_, make) => {
  it("repeats the same sequence for the same seed", () => {
    const a = make(42);
    const b = make(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it("gives a different sequence for another seed", () => {
    expect(make(1)()).not.toBe(make(2)());
  });

  it("stays in [0, 1) and spreads evenly", () => {
    const rand = make(7);
    const buckets = new Array(10).fill(0);
    for (let i = 0; i < 10000; i++) {
      const v = rand();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      buckets[Math.floor(v * 10)]++;
    }
    for (const n of buckets) expect(n).toBeGreaterThan(850);
  });
});
