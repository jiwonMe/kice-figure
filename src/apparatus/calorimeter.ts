import type {DiagramPainter} from "../graphics/diagram.js";
import {ellipse, metal} from "../graphics/projected.js";
import {roundWall, type GlassFrame} from "./glass-geometry.js";
type Kit = NonNullable<GlassFrame["thermal"]>;
type Rod = NonNullable<Kit["probe"]>;

/** A cutaway of the insulating shell. Its grain is reproducible and follows
 * the wall as the user changes the aspect ratio or the projection. */
function shell(p: DiagramPainter, t: GlassFrame, kit: Kit) {
  const {x, r, y, depth, ri, bi, bottom, wall, stroke: s} = t;
  const path =
    "M" +
    [x - r, y] +
    "V" +
    kit.base +
    "A" +
    [r, depth, 0, 0, 0, x + r, kit.base] +
    "V" +
    y +
    "H" +
    (x + ri) +
    "V" +
    bottom +
    "A" +
    [ri, bi, 0, 0, 1, x - ri, bottom] +
    "V" +
    y +
    "Z";
  p.path(path, s * 0.84, "#e9e9e9");
  if (wall <= 0) return;
  let seed = 617;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let grain = "";
  const dot = (x: number, y: number) => {
    const a = wall * 0.15 * (random() + 0.2);
    grain += "M" + [x, y] + "l" + [a * (random() - 0.5), a * (random() - 0.42)];
  };
  for (let i = 0; i < 155; i++) {
    const k = 0.13 + 0.74 * random(),
      u = random() * 2 - 1;
    if (i < 100) dot(x + (i % 2 ? 1 : -1) * (ri + wall * k), y + (kit.base - y) * random());
    else dot(x + (ri + wall * k) * u, bottom + wall * k + (bi + (depth - bi) * k) * Math.sqrt(1 - u * u));
  }
  p.path(grain, s * 0.54, undefined, "#636363", "round");
}
function socket(p: DiagramPainter, t: GlassFrame, stem: Rod) {
  const {x, r} = stem,
    {y, stroke: s} = t;
  const cap = roundWall(x, y - r, 2.39 * r, r * 0.76, y + r * 0.44);
  p.path(cap.outline, s * 0.73, metal);
  p.path(cap.top, s * 0.68, "#999");
}
function probe(p: DiagramPainter, t: GlassFrame, stem: Rod) {
  const {x, bottom, r, low, high, reading} = stem,
    {y, stroke: s} = t;
  const d = "M" + [x, y] + "V" + (bottom - r);
  const pen = Math.min(s * 1.45, r * 0.6);
  p.path(d, 2 * r + pen, undefined, "#161616", "round");
  p.path(d, 2 * r - pen * 0.38, undefined, "#fff", "round");
  const ticks = Array.from(
    {length: 41},
    (_, i) => "M" + [x - r * 0.82, high + ((low - high) * i) / 40] + "h" + (i % 5 === 0 ? 1.26 : 0.5) * r,
  );
  p.path(ticks.join(""), s * 0.69);
  p.path(d, s * 0.84, undefined, "#555");
  p.path("M" + [x, low] + "V" + reading, Math.max(s * 0.95, r * 0.55), undefined, "#222", "round");
  p.circle(x, bottom - r * 1.12, r * 0.85, s * 0.56, "#333");
  p.path("M" + [x + r * 0.63, y] + "V" + (bottom - r * 2), s * 0.35, undefined, "#999");
}
function stirrer(p: DiagramPainter, t: GlassFrame, stem: Rod) {
  const {x, r, bottom} = stem,
    {y, stroke: s} = t;
  const sign = stem.offset < 0 ? -1 : 1;
  const base = Math.min(t.ri * 0.228, r * 4);
  const bend = ellipse({x: x - sign * base, y: bottom}, base, base * 0.46);
  const d = "M" + [x, y] + "V" + bottom + bend;
  p.path(d, r * 1.23 + s, undefined, "#414141", "round");
  p.path(d, r * 1.23, undefined, "#999", "round");
}

export function drawCalorimeter(p: DiagramPainter, t: GlassFrame) {
  const kit = t.thermal!;
  const {x, y, r, depth, stroke: s} = t;
  shell(p, t, kit);
  if (kit.probe) probe(p, t, kit.probe);
  if (kit.stirrer) stirrer(p, t, kit.stirrer);
  const lid = roundWall(x, y, r, depth, y + kit.lid);
  p.path(lid.outline, s, metal);
  p.path(lid.top, s * 0.89, {
    ...metal,
    stops: [
      {offset: 0, color: "#2d2d2d"},
      {offset: 1, color: "#a7a7a7"},
    ],
  });
  if (kit.probe) {
    const q = kit.probe;
    socket(p, t, q);
    const r = q.r,
      limit = y - r * 0.95;
    const body =
      "M" +
      [q.x - r, limit] +
      "V" +
      (q.top + r) +
      "a" +
      [r, r, 0, 0, 1, 2 * r, 0] +
      "V" +
      limit +
      "q" +
      [-r, r * 0.34, -2 * r, 0] +
      "Z";
    p.path(body, s, "white");
    p.circle(q.x, q.top + r, r * 0.9, s * 0.7, "#777");
    p.circle(q.x, q.top + r, r * 0.44, s * 0.4, "#eee");
    const spacing = (q.low - q.high) / 40;
    for (let i = 0; i < 41; i++) {
      const v = q.high + spacing * i;
      if (v > limit) break;
      p.line(q.x - r * 0.82, v, q.x + (i % 5 === 0 ? 0.45 : -0.32) * r, v, s * 0.53);
    }
    p.line(q.x, q.high, q.x, limit, s * 0.54, "#888");
    if (q.reading < limit) p.line(q.x, q.reading, q.x, limit, r * 0.45, "#111");
  }
  if (kit.stirrer) {
    socket(p, t, kit.stirrer);
    const {x, r, top} = kit.stirrer;
    p.path("M" + [x, top] + "V" + (y - r), r * 1.23 + s, undefined, "#414141", "round");
    p.path("M" + [x, top] + "V" + (y - r), r * 1.23, undefined, "#999", "round");
    const grip = roundWall(x, top, r * 1.46, r * 0.62, Math.min(y - r * 1.5, top + r * 9));
    p.path(grip.outline, s * 0.77, metal);
    p.path(grip.top, s * 0.7, "#666");
  }
}
