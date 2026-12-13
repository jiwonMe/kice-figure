import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {InkPattern} from "./pattern-motifs.js";

export const stampKinds = ["dot", "ring", "cross", "vee", "bar", "diamond", "triangle", "square"] as const;
export type StampKind = (typeof stampKinds)[number];
export interface PatternStamp {
  kind: StampKind;
  /** Position within one repeat. Coordinates wrap at the opposite side. */
  u: number;
  v: number;
  /** Positive angles rotate counterclockwise. */
  angle?: number;
  scale?: number;
}

export const tileSeeds: PatternStamp[] = [
  {kind: "dot", u: 0.25, v: 0.25},
  {kind: "dot", u: 0.75, v: 0.75},
];
const round = (x: number) => +x.toFixed(4);
export const wrapTile = (n: number) => round(n - Math.floor(n)) % 1;
const rad = Math.PI / 180;

/** Relative geometry shared by the printed fill and the editable master cell. */
export function stampPath(k: StampKind, x: number, y: number, size: number, length: number, angle = 0) {
  const c = Math.cos(rad * angle),
    s = Math.sin(rad * angle),
    h = length / 2;
  const xy = (a: number, b: number) => [round(x + c * a + s * b), round(y - s * a + c * b)].join(",");
  if (k === "dot" || k === "ring") {
    const r = Math.max(0.0001, round(k === "dot" ? size : h));
    const arc = "a" + [r, r, 0, 1, 0];
    return "M" + round(x - r) + "," + round(y) + arc + "," + round(2 * r) + ",0" + arc + "," + round(-2 * r) + ",0Z";
  }
  const line = (a: number, b: number, u: number, v: number) => "M" + xy(a, b) + "L" + xy(u, v);
  switch (k) {
    case "bar":
      return line(-h, 0, h, 0);
    case "cross":
      return line(-h, 0, h, 0) + line(0, -h, 0, h);
    case "vee":
      return line(-h, -h * 0.73, 0, h * 0.73) + "L" + xy(h, -h * 0.73);
    case "triangle":
      return line(0, -h, h, h * 0.73) + "L" + xy(-h, h * 0.73) + "Z";
    case "diamond":
      return line(0, -h, h, 0) + "L" + xy(0, h) + "L" + xy(-h, 0) + "Z";
    case "square":
      return line(-h, -h, h, -h) + "L" + xy(h, h) + "L" + xy(-h, h) + "Z";
  }
}

export function tilePaths(m: InkPattern, origin: DiagramPoint, radius: number) {
  const stamps = m.symbols ?? tileSeeds,
    angle = m.angle ?? 0;
  const step = m.spacing,
    pitch = m.pitch ?? step,
    size = m.size ?? 1,
    length = m.length ?? Math.min(step, pitch) * 0.31;
  const c = Math.cos(rad * angle),
    s = Math.sin(rad * angle);
  const parts: string[] = [],
    dots: string[] = [];
  // Bound work using the expanded symbol extents, including the seam of a tile.
  let budget = 160000;
  for (const q of stamps) {
    const scale = q.scale ?? 1,
      extent = q.kind === "dot" ? size * scale : length * scale * 0.74 + size;
    const r = radius + extent;
    const x = (q.u * pitch + (m.offset ?? 0)) % pitch,
      y = (q.v * step + (m.phase ?? 0)) % step;
    const first = Math.ceil((-r - x) / pitch),
      last = Math.floor((r - x) / pitch);
    const top = Math.ceil((-r - y) / step),
      bottom = Math.floor((r - y) / step);
    budget -= (bottom - top + 1) * (last - first + 1);
    if (!Number.isFinite(budget) || budget < 0 || step <= 0 || pitch <= 0)
      throw Error("Pattern density exceeds the drawing limit");
    for (let j = top; j <= bottom; j++) {
      const v = y + j * step;
      for (let i = first; i <= last; i++) {
        const u = x + i * pitch;
        if (u * u + v * v > r * r) continue;
        const p = stampPath(
          q.kind,
          origin.x + u * c + v * s,
          origin.y - u * s + v * c,
          size * scale,
          length * scale,
          angle + (q.angle ?? 0),
        );
        (q.kind === "dot" ? dots : parts).push(p);
      }
    }
  }
  return {dots: dots.join(""), lines: parts.join("")};
}

export const symbolLimit = 64;
/** Keep worst-case work bounded even for large diagonal fills with many
 * symbols. The renderer also checks the exact count on untrusted input. */
export function minTileStep(pattern: InkPattern, radius: number) {
  const symbols = pattern.symbols ?? tileSeeds;
  const widest = symbols.reduce(
    (w, q) =>
      Math.max(
        w,
        (q.scale ?? 1) *
          (q.kind === "dot"
            ? (pattern.size ?? 1)
            : (pattern.length ?? Math.min(pattern.spacing, pattern.pitch ?? pattern.spacing) * 0.31) * 0.74 +
              (pattern.size ?? 1)),
      ),
    0,
  );
  const rings = Math.max(1, Math.floor((Math.sqrt(146000 / Math.max(1, symbols.length)) - 2) / 2));
  return Math.max(0.1, Math.ceil((100 * (radius + widest)) / rings) / 100);
}
