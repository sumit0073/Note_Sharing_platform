import { describe, expect, it } from "vitest";
import { INK_STEPS, contourPath, inkShapes, inkCoverRadius, inkFrames, inkVeins, veinPoint, veinReach, parseTheme, resolveTheme } from "@/lib/theme-ink";

function contains(polygon: { x: number; y: number }[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

describe("StudySphere branching ink theme", () => {
  it("keeps existing theme preferences", () => {
    expect(["light", "dark", "system", null, "invalid"].map(parseTheme)).toEqual(["light", "dark", "system", "system", "system"]);
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it.each([{ w: 390, h: 844 }, { w: 1440, h: 900 }, { w: 320, h: 568 }])("starts as branching narrow veins and fills a $w × $h viewport", ({ w, h }) => {
    const origin = { x: w - 70, y: 38 };
    const veins = inkVeins(origin, w, h);
    expect(veins.filter(v => v.depth === 0)).toHaveLength(6);
    expect(veins.filter(v => v.depth === 1)).toHaveLength(10);
    expect(veins.filter(v => v.depth === 2)).toHaveLength(5);
    for (const vein of veins) {
      if (vein.parent !== undefined && vein.anchor !== undefined) {
        const parent = veins[vein.parent];
        expect(vein.start).toEqual(veinPoint(parent, vein.anchor));
        expect(veinReach(parent, vein.delay)).toBeGreaterThan(vein.anchor);
      }
    }
    const first = inkShapes(origin, w, h, 0, veins);
    expect(Math.max(...first[0].map(p => Math.hypot(p.x - origin.x, p.y - origin.y)))).toBeLessThan(3);
    const coverage = (t: number) => {
      const shapes = inkShapes(origin, w, h, t, veins);
      let covered = 0;
      for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
        if (shapes.some(shape => contains(shape, (i + .5) * w / 24, (j + .5) * h / 24))) covered++;
      }
      return covered / (24 * 24);
    };
    expect(coverage(.38)).toBeGreaterThan(.015);
    expect(coverage(.38)).toBeLessThan(.24);
    expect(coverage(.82)).toBeGreaterThan(.70);
    expect(coverage(1)).toBe(1);
    const end = inkShapes(origin, w, h, 1, veins);
    expect(Math.min(...end[0].map(p => Math.hypot(p.x - origin.x, p.y - origin.y)))).toBeGreaterThan(inkCoverRadius(origin, w, h) - 1);
  });

  it("generates finite, reversible multi-subpath clips with equal command counts", () => {
    const frames = inkFrames({ x: 290, y: 42 }, 390, 844);
    expect(frames).toHaveLength(INK_STEPS + 1);
    expect(frames[0].offset).toBe(0);
    expect(frames.at(-1)?.offset).toBe(1);
    const subpaths = frames[0].clipPath.match(/M/g)?.length;
    const commands = frames[0].clipPath.match(/Q/g)?.length;
    expect(subpaths).toBe(22);
    for (const frame of frames) {
      expect(frame.clipPath.match(/M/g)).toHaveLength(subpaths!);
      expect(frame.clipPath.match(/Q/g)).toHaveLength(commands!);
      expect(frame.clipPath).not.toMatch(/NaN|Infinity/);
    }
    expect(contourPath([])).toBe("M0 0 Z");
  });
});
