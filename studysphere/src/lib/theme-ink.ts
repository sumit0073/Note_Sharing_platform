export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = Exclude<ThemePreference, "system">;
export type InkPoint = { x: number; y: number };
export const THEME_KEY = "studysphere-theme";
export const INK_DURATION = 1450;
export const INK_STEPS = 28;
const RIBBON_SAMPLES = 13;
const POOL_SAMPLES = 24;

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

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Vein = {
  start: InkPoint;
  end: InkPoint;
  delay: number;
  duration: number;
  depth: number;
  seed: number;
  parent?: number;
  anchor?: number;
};

/** An asymmetric, sinuous centerline. Branches share the exact attachment point. */
export function veinPoint(vein: Vein, s: number): InkPoint {
  const t = clamp(s);
  const dx = vein.end.x - vein.start.x;
  const dy = vein.end.y - vein.start.y;
  const envelope = Math.sin(Math.PI * t) ** .8;
  const phase = vein.seed * 2.399963;
  const sway = envelope * (.105 * Math.sin(t * Math.PI * 2.8 + phase) +
    .031 * Math.sin(t * Math.PI * 6.1 - phase));
  return { x: lerp(vein.start.x, vein.end.x, t) - dy * sway, y: lerp(vein.start.y, vein.end.y, t) + dx * sway };
}

function tangent(vein: Vein, s: number): InkPoint {
  const a = veinPoint(vein, s - .004);
  const b = veinPoint(vein, s + .004);
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
}

export function veinReach(vein: Vein, progress: number) {
  const t = clamp((progress - vein.delay) / vein.duration);
  // Grow quickly but slow slightly as each tip reaches its destination.
  return 1 - (1 - t) ** 1.25;
}

function fork(parent: Vein, parentIndex: number, anchor: number, side: number, lengthRatio: number, seed: number): Vein {
  const start = veinPoint(parent, anchor);
  const direction = tangent(parent, anchor);
  const angle = Math.atan2(direction.y, direction.x) + side * (.46 + .17 * Math.sin(seed));
  const length = Math.hypot(parent.end.x - parent.start.x, parent.end.y - parent.start.y) * lengthRatio;
  // The inverse growth curve gives the instant the parent reaches the fork.
  const arrival = parent.delay + parent.duration * (1 - (1 - anchor) ** .8);
  return {
    start,
    end: { x: start.x + Math.cos(angle) * length, y: start.y + Math.sin(angle) * length },
    delay: arrival + .025,
    duration: .26 + .045 * Math.sin(seed * 1.2),
    depth: parent.depth + 1,
    seed,
    parent: parentIndex,
    anchor,
  };
}

/** A tree of distinct trunks, bifurcations and fine offshoots, not a radial wave. */
export function inkVeins(origin: InkPoint, width: number, height: number): Vein[] {
  const targets = [
    [-.07, .07], [-.09, .57], [.23, 1.08], [.68, 1.11], [1.07, .73], [1.06, -.06],
  ];
  const veins: Vein[] = targets.map(([x, y], i) => ({
    start: origin, end: { x: width * x, y: height * y },
    delay: i === 1 ? 0 : .017 + (i % 3) * .021,
    duration: .36 + (i % 3) * .035,
    depth: 0, seed: i + 1,
  }));
  // Stagger the branches and vary their lengths to avoid a symmetrical starburst.
  for (let i = 0; i < 5; i++) {
    const first = fork(veins[i], i, .32 + (i % 3) * .07, i % 2 ? -1 : 1, .47, i * 3 + 12);
    const second = fork(veins[i], i, .59 + (i % 2) * .09, i % 2 ? 1 : -1, .42, i * 3 + 13);
    const firstIndex = veins.length;
    veins.push(first, second);
    veins.push(fork(first, firstIndex, .50 + (i % 2) * .12, i % 2 ? 1 : -1, .54, i * 3 + 14));
  }
  return veins;
}

function ribbon(vein: Vein, progress: number, radius: number): InkPoint[] {
  const reach = veinReach(vein, progress);
  const depthScale = .64 ** vein.depth;
  const earlyWidth = Math.max(2.4, Math.min(6, radius * .0045)) * depthScale;
  // First grow narrow vascular lines; only later thicken them into connected ink.
  const spread = smooth((progress - .51 - vein.depth * .018) / .46) ** 1.5;
  const width = earlyWidth + radius * (.44 * depthScale) * spread;
  const top: InkPoint[] = [], bottom: InkPoint[] = [];
  for (let i = 0; i < RIBBON_SAMPLES; i++) {
    const f = i / (RIBBON_SAMPLES - 1);
    const s = f * reach;
    const p = veinPoint(vein, s);
    const d = tangent(vein, s);
    const taper = (1 - f) ** .52;
    const texture = .86 + .19 * Math.sin(s * 17 + vein.seed) + .13 * Math.sin(s * 32 - vein.seed);
    const r = reach === 0 ? 0 : width * taper * texture * Math.min(1, reach * 9);
    // All ribbons wind in the same direction; nonzero clip fill unions overlaps.
    top.push({ x: p.x + d.y * r, y: p.y - d.x * r });
    bottom.push({ x: p.x - d.y * r, y: p.y + d.x * r });
  }
  return top.concat(bottom.reverse());
}

export function inkShapes(origin: InkPoint, width: number, height: number, progress: number, veins = inkVeins(origin, width, height)): InkPoint[][] {
  const t = clamp(progress);
  const radius = inkCoverRadius(origin, width, height);
  // A tiny reservoir at the toggle grows only in the last phase, after the
  // branching ribbons have merged. It guarantees complete corner coverage.
  const pool = 2 + radius * smooth((t - .84) / .16);
  const ring = Array.from({ length: POOL_SAMPLES }, (_, i) => {
    const a = i / POOL_SAMPLES * Math.PI * 2;
    return { x: origin.x + Math.cos(a) * pool, y: origin.y + Math.sin(a) * pool };
  });
  return [ring, ...veins.map(vein => ribbon(vein, t, radius))];
}

const rounded = (n: number) => Number(n.toFixed(1));
const point = (p: InkPoint) => `${rounded(p.x)} ${rounded(p.y)}`;
const midpoint = (a: InkPoint, b: InkPoint): InkPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Compact smooth, closed paths. Every frame has identical path topology. */
export function contourPath(points: InkPoint[]): string {
  const n = points.length;
  if (!n) return "M0 0 Z";
  const path = [`M${point(midpoint(points[n - 1], points[0]))}`];
  for (let i = 0; i < n; i++) {
    path.push(`Q${point(points[i])} ${point(midpoint(points[i], points[(i + 1) % n]))}`);
  }
  return path.join(" ") + " Z";
}

export function inkFrames(origin: InkPoint, width: number, height: number) {
  const veins = inkVeins(origin, width, height);
  return Array.from({ length: INK_STEPS + 1 }, (_, i) => ({
    offset: i / INK_STEPS,
    clipPath: `path("${inkShapes(origin, width, height, i / INK_STEPS, veins).map(contourPath).join(" ")}")`,
  }));
}
