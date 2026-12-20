export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = Exclude<ThemePreference, "system">;
export type InkPoint = { x: number; y: number };
export const THEME_KEY = "studysphere-theme";
export const INK_DURATION = 1000;
export const INK_SAMPLES = 120;
export const INK_STEPS = 22;

export function parseTheme(value: unknown): ThemePreference {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

export function inkCoverRadius(origin: InkPoint, width: number, height: number) {
  return Math.max(
    Math.hypot(origin.x, origin.y),
    Math.hypot(width - origin.x, origin.y),
    Math.hypot(origin.x, height - origin.y),
    Math.hypot(width - origin.x, height - origin.y),
  ) + 48;
}

const turn = Math.PI * 2;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const angleDistance = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/**
 * A single continuous, asymmetric ink boundary. Narrow lobes race ahead of the
 * surrounding body, then widen and merge near the end of the reveal.
 */
export function inkContour(origin: InkPoint, width: number, height: number, progress: number): InkPoint[] {
  const t = clamp(progress, 0, 1);
  const radius = inkCoverRadius(origin, width, height);
  const heading = Math.atan2(height * .60 - origin.y, width * .42 - origin.x);
  const growth = t * t * (3 - 2 * t);
  const pulse = Math.sin(Math.PI * t) ** .9;
  const branches = [
    { angle: -.06, length: .36, width: .085 },
    { angle: -.57, length: .26, width: .11 },
    { angle: .48, length: .29, width: .10 },
    { angle: 1.08, length: .19, width: .13 },
    { angle: -1.18, length: .22, width: .12 },
    { angle: 2.02, length: .15, width: .16 },
    { angle: -2.18, length: .16, width: .13 },
    { angle: 2.89, length: .13, width: .15 },
  ];
  return Array.from({ length: INK_SAMPLES }, (_, index) => {
    const a = index / INK_SAMPLES * turn;
    const relative = a - heading;
    const drift = .09 * Math.sin(t * Math.PI * 3 + relative * 2);
    let lobes = 0;
    for (const branch of branches) {
      const d = angleDistance(relative, branch.angle + drift * Math.cos(branch.angle * 2));
      const width = branch.width + t * .09;
      lobes += branch.length * Math.exp(-.5 * (d / width) ** 2);
    }
    const ripple = .025 * Math.sin(relative * 9 + t * 6) + .015 * Math.cos(relative * 17 - t * 3);
    const bias = .032 * Math.cos(relative);
    const distance = Math.max(2, 2 + radius * (growth + pulse * (lobes + ripple + bias)));
    return { x: origin.x + Math.cos(a) * distance, y: origin.y + Math.sin(a) * distance };
  });
}

const rounded = (n: number) => Number(n.toFixed(1));

/** Fixed-command cubic paths interpolate continuously in CSS. */
export function contourPath(points: InkPoint[]): string {
  const n = points.length;
  if (!n) return "M0 0 Z";
  const point = (p: InkPoint) => `${rounded(p.x)} ${rounded(p.y)}`;
  const path = [`M${point(points[0])}`];
  for (let i = 0; i < n; i++) {
    const a = points[(i - 1 + n) % n];
    const b = points[i];
    const c = points[(i + 1) % n];
    const d = points[(i + 2) % n];
    // Catmull-Rom converted to cubic Béziers, with moderated tangent length.
    const c1 = { x: b.x + (c.x - a.x) / 7, y: b.y + (c.y - a.y) / 7 };
    const c2 = { x: c.x - (d.x - b.x) / 7, y: c.y - (d.y - b.y) / 7 };
    path.push(`C${point(c1)} ${point(c2)} ${point(c)}`);
  }
  return path.join(" ") + " Z";
}

export function inkFrames(origin: InkPoint, width: number, height: number) {
  return Array.from({ length: INK_STEPS + 1 }, (_, i) => ({
    offset: i / INK_STEPS,
    clipPath: `path("${contourPath(inkContour(origin, width, height, i / INK_STEPS))}")`,
  }));
}
