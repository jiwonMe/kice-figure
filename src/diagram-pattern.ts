import {seeded} from "./seeded.js";
import type {DiagramPainter} from "./diagram.js";
import type {DiagramPoint} from "./diagram-types.js";
import {rad} from "./orbit-geometry.js";

export interface InkPattern {
  kind: "hatch" | "dots" | "grain" | "fibers";
  seed?: number;
  length?: number;
  opacity?: number;
  spacing: number;
  angle?: number;
  size?: number;
  phase?: number;
  color?: string;
}
/** One clipped print path for all lines or dots. No raster fill is involved. */
export function inkPattern(p: DiagramPainter, d: string, m: InkPattern, center: DiagramPoint, radius: number) {
  const step = m.spacing,
    n = Math.ceil(radius / step) + 1;
  const irregular = m.kind === "grain" || m.kind === "fibers";
  const dots = m.kind === "dots" || m.kind === "grain";
  if (!Number.isFinite(n) || n > (dots || irregular ? 180 : 4096))
    throw Error("Pattern density exceeds the drawing limit");
  const theta = (m.angle ?? (dots ? 0 : 45)) * rad,
    c = Math.cos(theta),
    s = Math.sin(theta);
  const at = (u: number, v: number) => [center.x + u * c + v * s, center.y - u * s + v * c].join(",");
  const size = m.size ?? 1,
    phase = (m.phase ?? 0) % step;
  const marks = p.marks;
  let path = "";
  if (irregular) {
    const rng = seeded(m.seed ?? 17);
    const fmt = (v: number) => Math.round(v * 100) / 100;
    const xy = (x: number, y: number) => fmt(x) + "," + fmt(y);
    const length = m.length ?? step * 2.5;
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const v = (j + rng() - 0.5) * step + phase,
          u = (i + rng() - 0.5) * step;
        if (u * u + v * v > (radius + step) ** 2) continue;
        const x = center.x + c * u + s * v,
          y = center.y - s * u + c * v;
        if (dots) {
          const r = Math.max(0.01, fmt(size * (0.28 + 0.72 * rng())));
          const arc = "a" + [r, r, 0, 1, 0];
          path += "M" + xy(x - r, y) + arc + "," + xy(2 * r, 0) + arc + "," + xy(-2 * r, 0) + "Z";
        } else {
          const a = theta + (rng() - 0.5) * 1.7,
            w = (length * (0.55 + 0.7 * rng())) / 2;
          const dx = w * Math.cos(a),
            dy = -w * Math.sin(a),
            bend = rng() - 0.5;
          path += "M" + xy(x - dx, y - dy) + "Q" + xy(x - dy * bend, y + dx * bend) + " " + xy(x + dx, y + dy);
        }
      }
  } else
    for (let j = -n; j <= n; j++) {
      const y = j * step + phase;
      if (!dots) path += "M" + at(-radius, y) + "L" + at(radius, y);
      else
        for (let i = -n; i <= n; i++) {
          const x = (i + (j % 2) * 0.5) * step;
          if (x * x + y * y > (radius + size) ** 2) continue;
          path +=
            "M" +
            at(x - size, y) +
            "a" +
            [size, size, 0, 1, 0, 2 * size, 0] +
            "a" +
            [size, size, 0, 1, 0, -2 * size, 0] +
            "Z";
        }
    }
  if (!path) return;
  p.path(path, dots ? 0 : size, dots ? (m.color ?? "black") : undefined, m.color);
  const pattern = marks.pop()!;
  if (m.opacity !== undefined) pattern.encode!.update!.opacity = {value: m.opacity};
  marks.push({type: "group", clip: {path: {signal: JSON.stringify(d)}}, marks: [pattern]});
}
