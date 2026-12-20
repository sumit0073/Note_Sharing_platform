import { describe, expect, it } from "vitest";
import { INK_SAMPLES, INK_STEPS, contourPath, inkContour, inkCoverRadius, inkFrames, parseTheme, resolveTheme } from "@/lib/theme-ink";

describe("StudySphere ink theme", () => {
  it("keeps the existing three preferences and rejects invalid storage values", () => {
    expect(["light", "dark", "system", null, "invalid"].map(parseTheme)).toEqual(["light", "dark", "system", "system", "system"]);
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it.each([{ w: 390, h: 844 }, { w: 1440, h: 900 }, { w: 320, h: 568 }])("begins at the toggle and fully covers a $w × $h viewport", ({ w, h }) => {
    const origin = { x: w - 70, y: 38 };
    const first = inkContour(origin, w, h, 0);
    const last = inkContour(origin, w, h, 1);
    const radius = (p: { x: number; y: number }) => Math.hypot(p.x - origin.x, p.y - origin.y);
    expect(first).toHaveLength(INK_SAMPLES);
    expect(Math.max(...first.map(radius))).toBeLessThan(3);
    expect(Math.min(...last.map(radius))).toBeGreaterThan(inkCoverRadius(origin, w, h) - 1);
    const mid = inkContour(origin, w, h, .35).map(radius);
    expect(Math.max(...mid) - Math.min(...mid)).toBeGreaterThan(70);
  });

  it("generates finite, reversible paths with equal cubic command counts", () => {
    const frames = inkFrames({ x: 290, y: 42 }, 390, 844);
    expect(frames).toHaveLength(INK_STEPS + 1);
    expect(frames[0].offset).toBe(0);
    expect(frames.at(-1)?.offset).toBe(1);
    for (const frame of frames) {
      expect(frame.clipPath.match(/C/g)).toHaveLength(INK_SAMPLES);
      expect(frame.clipPath).not.toMatch(/NaN|Infinity/);
    }
    expect(contourPath([])).toBe("M0 0 Z");
  });
});
