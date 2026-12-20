import { describe, expect, it } from "vitest";
import { DEFAULT_THEME_ANIMATION, parseThemeAnimation, themeAnimationFrames } from "@/lib/theme-animation";
import { CURTAIN_DURATION, CURTAIN_SAMPLES, CURTAIN_STEPS, curtainContour } from "@/lib/theme-curtain";
import { INK_DURATION, INK_STEPS, inkCoverRadius } from "@/lib/theme-ink";

describe("theme animation preference", () => {
  it("defaults to the restored curtain and accepts both supported choices", () => {
    expect(DEFAULT_THEME_ANIMATION).toBe("curtain");
    expect([undefined, null, "unknown", "curtain", "veins"].map(parseThemeAnimation))
      .toEqual(["curtain", "curtain", "curtain", "curtain", "veins"]);
  });

  it.each([{w:320,h:568}, {w:390,h:844}, {w:1440,h:900}])("restores the original curtain on a $w × $h viewport", ({ w, h }) => {
    const origin = { x: w - 70, y: 38 };
    const radius = (p: { x: number; y: number }) => Math.hypot(p.x - origin.x, p.y - origin.y);
    expect(Math.max(...curtainContour(origin, w, h, 0).map(radius))).toBeLessThan(3);
    expect(Math.min(...curtainContour(origin, w, h, 1).map(radius))).toBeGreaterThan(inkCoverRadius(origin, w, h) - 1);
    const curtain = themeAnimationFrames("curtain", origin, w, h);
    const veins = themeAnimationFrames("veins", origin, w, h);
    expect(curtain.duration).toBe(CURTAIN_DURATION);
    expect(veins.duration).toBe(INK_DURATION);
    expect(curtain.frames).toHaveLength(CURTAIN_STEPS + 1);
    expect(veins.frames).toHaveLength(INK_STEPS + 1);
    for (const frame of curtain.frames) {
      expect(frame.clipPath.match(/M/g)).toHaveLength(1);
      expect(frame.clipPath.match(/C/g)).toHaveLength(CURTAIN_SAMPLES);
      expect(frame.clipPath).not.toMatch(/NaN|Infinity/);
    }
    for (const frame of veins.frames) {
      expect(frame.clipPath.match(/M/g)).toHaveLength(22);
    }
  });
});
