import type {LinearGradient} from "vega";
import {DiagramPainter} from "../graphics/diagram.js";
import {ellipse, metal, polygon} from "../graphics/projected.js";
import type {GlassFrame} from "./glass-geometry.js";

const steel: LinearGradient = {
  ...metal,
  stops: [
    {offset: 0, color: "#999"},
    {offset: 0.5, color: "#fff"},
    {offset: 1, color: "#888"},
  ],
};

export function drawGlassStand(p: DiagramPainter, t: GlassFrame) {
  const b = t.burette!,
    v = b.stand!,
    {x, y, base, width, depth, diameter: w} = v;
  const sw = t.stroke * 0.75,
    c = v.center,
    front = base + v.gap,
    back = front - depth;
  const a = c - width / 2,
    z = c + width / 2,
    foot = width * 0.076;
  p.path(
    polygon({x: a, y: front}, {x: a + depth * 0.45, y: back}, {x: z - depth * 0.32, y: back}, {x: z, y: front}),
    sw,
    {
      gradient: "linear",
      x1: 0,
      x2: 0,
      y1: 0,
      y2: 1,
      stops: [
        {offset: 0, color: "#ccc"},
        {offset: 1, color: "white"},
      ],
    },
  );
  p.path(
    "M" +
      [a, front] +
      "H" +
      z +
      "v" +
      foot +
      "h" +
      -width * 0.19 +
      "l" +
      [-w * 0.5, -foot * 0.36] +
      "H" +
      (a + width * 0.22) +
      "l" +
      [-w * 0.5, foot * 0.36] +
      "H" +
      a +
      "Z",
    sw,
    "#ccc",
  );
  p.rect(x - w * 0.5, b.top, w, base - b.top - w, sw, steel);
  p.rect(x - w, base - w * 2.08, w * 2, w * 2.24, sw, steel);
  p.path(ellipse({x, y: base - w * 2.08}, w, 0.37 * w), sw, "white");
  p.path(ellipse({x, y: base + w * 0.16}, w, 0.37 * w), sw, "#ccc");
  const dir = x < b.cx ? 1 : -1;
  const at = (u: number, h: number) => ({x: b.cx + dir * u * w, y: y + h * w});
  const length = Math.abs(b.cx - x) / w;
  for (const d of [-1, 1]) {
    p.path(
      polygon(
        at(-3.48, 0.54 * d),
        at(-1.21, 2.94 * d),
        at(2.46, 1.46 * d),
        at(2.92, 1.98 * d),
        at(3.54, 1.59 * d),
        at(1.06, 0.81 * d),
        at(-1.52, 1.25 * d),
      ),
      sw,
      steel,
    );
    p.circle(at(-1.21, 0).x, y + 2.94 * d * w, w * 0.52, sw, "#eee");
  }
  p.path(
    polygon(
      at(-length - 2.6, -0.96),
      at(-3.1, -0.96),
      at(-1.62, -1.79),
      at(0.1, -0.68),
      at(-1.3, 0),
      at(0.1, 0.68),
      at(-1.62, 1.79),
      at(-3.1, 0.96),
      at(-length - 2.6, 0.96),
    ),
    sw,
    steel,
  );
  p.circle(x, y, 0.71 * w, sw, "#999");
  p.line(x - w * 0.51, y + w * 0.51, x + w * 0.51, y - w * 0.51, sw * 2.57, "white");
  p.line(x - w * 0.51, y + w * 0.51, x + w * 0.51, y - w * 0.51, sw);
}

export function drawBurette(p: DiagramPainter, t: GlassFrame) {
  const b = t.burette!,
    {s, cx: x, top, tap, low, taper, end, r, line, divisions, side, d} = b;
  const sw = t.stroke * 0.84,
    l = x - r;
  const tip = Math.min(r * 0.26, t.w * 0.024);
  p.rect(x - tip, low, 2 * tip, end - low, sw, "white");
  p.path(d, sw, "white");
  if (b.level > 0) {
    const v = s.fill ?? "#cecece";
    const liquid =
      "M" +
      [l, line] +
      "V" +
      low +
      "Q" +
      [l, low + taper * 0.5, x, low + taper * 0.72] +
      "Q" +
      [x + r, low + taper * 0.5, x + r, low] +
      "V" +
      line +
      "Z";
    p.path(liquid, 0, {
      ...steel,
      stops: [
        {offset: 0, color: v},
        {offset: 0.4, color: "#fff"},
        {offset: 1, color: v},
      ],
    });
    if (b.level < 1) p.path("M" + [l, line] + "q" + [r, r * 0.28, 2 * r, 0], sw * 0.68);
    p.path(d, sw);
  }
  for (let i = 1; i < divisions; i++) {
    const y = top + (i * (low - top)) / divisions,
      width = r * (i % 10 === 0 ? 1.12 : i % 5 === 0 ? 0.81 : 0.45);
    p.line(x + side * r, y, x + side * (r - width), y, Math.min(sw * 0.77, ((low - top) / divisions) * 0.47));
  }
  const a = b.valveWidth * 0.5,
    h = Math.min(r * 1.41, t.w * 0.099);
  p.rect(x - a, tap - h * 0.5, 2 * a, h, sw, "white");
  for (const j of [-1, 1]) {
    p.rect(x + j * a - h * 0.14, tap - h * 0.71, h * 0.28, 1.42 * h, sw, "#ddd");
  }
  p.path(
    "M" +
      [x + a, tap - h * 0.32] +
      "h" +
      h * 0.68 +
      "q" +
      [h * 0.49, -h * 0.99, h * 0.61, h * 0.32] +
      "q" +
      [-h * 0.12, h * 1.31, -h * 0.61, h * 0.32] +
      "h" +
      -h * 0.68 +
      "Z",
    sw,
    "white",
  );
  if (s.closed) p.line(x - h * 0.36, tap, x + h * 0.36, tap, sw * 1.25);
  else for (const j of [-1, 1]) p.line(x + j * tip, tap - h * 0.47, x + j * tip, tap + h * 0.47, sw * 0.62);
  const n = s.closed ? 0 : (s.drops ?? 0);
  if (end < t.surface)
    for (let i = 0; i < n; i++) {
      const v = (i + 0.61) / (n + 0.34),
        y = end + (t.surface - end) * v * v;
      const w = Math.min(t.w * 0.017, tip);
      p.path(
        "M" +
          [x, y - w * 1.48] +
          "c" +
          [-w * 0.35, w * 0.24, -w * 1.65, w * 2.72, 0, w * 2.8] +
          "c" +
          [w * 1.63, 0, w * 0.36, -w * 2.67, 0, -w * 2.8] +
          "Z",
        sw * 0.91,
        steel,
      );
    }
}
