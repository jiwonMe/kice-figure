import type {DiagramPainter} from "../graphics/diagram.js";
import {naturalFrame} from "../earth/natural-geometry.js";
import {seeded} from "../graphics/seeded.js";
import type {GlassFrame} from "./glass-geometry.js";
import {roundWall} from "./glass-geometry.js";

/** Generate one repeatable bed in projected coordinates. Rows and top grains
 * are clipped to the interior, independent of any drawing's paper size. */
export function drawBed(p: DiagramPainter, f: GlassFrame) {
  const {q, x, floor, ri: r, di: d, bi, bottom, bedSize, stroke} = f;
  const b = q.bed;
  if (!b || !b.level) return;
  const {outline, top, face} = roundWall(x, floor, r, d, bottom, bi);
  const texture = b.texture ?? "grains",
    pores = texture === "pores",
    sand = texture === "sand";
  const ink = b.fill ?? (pores ? "#bfbfbf" : sand ? "#ddd" : "#b8b8b8");
  const width = stroke * 0.45;
  p.path(outline, width, ink);
  p.path(top, width, b.surfaceFill ?? (texture === "solid" ? ink : "#e0e0e0"));
  if (texture === "solid") return;
  const size = Math.max(bedSize, r / 135),
    random = seeded(b.seed ?? 167);
  const layers = [
    {d: face, upper: false},
    {d: top, upper: true},
  ];
  for (const layer of layers) {
    const upper = layer.upper,
      start = upper ? floor - d : floor,
      end = upper ? floor + d : bottom + bi;
    const step = size * (upper ? 0.54 : 0.65) * (pores ? 1.46 : 1);
    if (((r * 2) / size + 2) * ((end - start) / step + 2) > 8000) throw RangeError("Choose a larger sediment size");
    const outlineWidth = Math.min(stroke * 0.49, size * 0.12),
      startMark = p.marks.length;
    let path = "";
    for (let j = 0; j <= (end - start) / step + 1; j++) {
      let u = x - r - size * (j % 2) * 0.5;
      while (u < x + r + size) {
        const w = size * (0.38 + random() * 0.94) * (pores ? 0.92 : 1);
        const h = w * (upper ? 0.26 + random() * 0.23 : 0.4 + random() * 0.49);
        const cx = u + w * 0.5;
        const cy = start + (j + random() * 0.45 - 0.2) * step;
        if (
          upper
            ? (cx - x) ** 2 / r ** 2 + (cy - floor) ** 2 / d ** 2 < 1.24
            : cy >= floor + d * Math.sqrt(Math.max(0, 1 - ((cx - x) / r) ** 2)) - size * 0.72
        ) {
          const angle = (random() - 0.5) * (upper ? 33 : 92);
          const seed = Math.floor(random() * 1e7);
          if (sand) {
            const radius = size * (0.091 + random() * 0.138);
            path +=
              "M" +
              [cx - radius, cy] +
              "a" +
              [radius, radius, 0, 1, 0, radius * 2, 0] +
              "a" +
              [radius, radius, 0, 1, 0, -radius * 2, 0] +
              "Z";
          } else {
            const grain = naturalFrame({
              id: "grain",
              kind: "grain",
              x: cx,
              y: cy,
              width: w,
              height: h,
              angle,
              seed,
              variation: pores ? 0.91 : 0.46,
            });
            const k = pores ? (upper ? 250 : 230) : Math.round(upper ? 220 + random() * 35 : 140 + random() * 82);
            p.path(grain.path, outlineWidth, "rgb(" + k + "," + k + "," + k + ")");
          }
        }
        u += w * (pores ? 1.8 : 0.83);
      }
    }
    if (path) p.path(path, 0, "#555");
    const marks = p.marks.splice(startMark);
    if (marks.length) p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(layer.d)}}, marks});
  }
  p.path(outline, width);
}
