import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CHAPTERS } from "./chapters";
import { MAX_DEPTH, pressureAtm } from "./descent";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const publicFile = (src: string) => join(process.cwd(), "public", src);

describe("chapters", () => {
  it("have unique ids", () => {
    const ids = CHAPTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("run in depth order from the surface to the bottom", () => {
    expect(CHAPTERS[0].kind).toBe("hero");
    expect(CHAPTERS[0].depth).toBe(0);
    expect(CHAPTERS[CHAPTERS.length - 1].depth).toBe(MAX_DEPTH);
    for (let i = 1; i < CHAPTERS.length; i++) {
      expect(CHAPTERS[i].depth).toBeGreaterThan(CHAPTERS[i - 1].depth);
    }
  });

  it("all have something to read", () => {
    for (const c of CHAPTERS) expect(c.title ?? c.body).toBeTruthy();
  });

  it("state a pressure the depth model agrees with", () => {
    const chapter = CHAPTERS.find((c) => c.id === "pressione");
    const stated = Number(chapter?.body?.match(/Oltre (\d+) atmosfere/)?.[1]);
    expect(stated).toBeGreaterThan(0);
    expect(pressureAtm(chapter!.depth)).toBeGreaterThan(stated);
  });
});

describe("plates", () => {
  const plates = CHAPTERS.flatMap((c) => (c.plate ? [c.plate] : []));

  it("point at files that ship with the site", () => {
    for (const p of plates) {
      expect(existsSync(publicFile(p.src)), p.src).toBe(true);
      if (p.video) expect(existsSync(publicFile(p.video.src)), p.video.src).toBe(true);
    }
  });

  it("describe every image for screen readers", () => {
    for (const p of plates) expect(p.alt.length).toBeGreaterThan(20);
  });

  it("number stills and films separately, in reading order", () => {
    const films = plates.filter((p) => p.video).map((p) => p.number);
    const stills = plates.filter((p) => !p.video).map((p) => p.number);
    expect(films).toEqual(ROMAN.slice(0, films.length));
    expect(stills).toEqual(ROMAN.slice(0, stills.length));
  });
});
