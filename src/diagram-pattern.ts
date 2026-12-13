import type {DiagramPainter} from "./diagram.js";
import type {DiagramPoint} from "./diagram-types.js";
import {rad} from "./orbit-geometry.js";

export interface InkPattern {
  kind: "hatch" | "dots";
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
  const dots = m.kind === "dots";
  if (!Number.isFinite(n) || n > (dots ? 180 : 4096)) throw Error("Pattern density exceeds the drawing limit");
  const theta = (m.angle ?? (dots ? 0 : 45)) * rad,
    c = Math.cos(theta),
    s = Math.sin(theta);
  const at = (u: number, v: number) => [center.x + u * c + v * s, center.y - u * s + v * c].join(",");
  const size = m.size ?? 1,
    phase = (m.phase ?? 0) % step;
  const marks = p.marks;
  let path = "";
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
  marks.push({type: "group", clip: {path: {signal: JSON.stringify(d)}}, marks: [pattern]});
}
