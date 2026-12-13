import {DiagramPainter} from "../graphics/diagram.js";
import type {StatePathMark} from "./state-types.js";
import {stateLayout} from "./state-geometry.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {diagramGuide} from "../graphics/diagram-guides.js";
import {paintDirectedCurve} from "../drawing/directed-curve.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export function axisBreak(
  p: DiagramPainter,
  center: DiagramPoint,
  horizontal: boolean,
  size: number,
  sw: number,
  style: "wave" | "slashes" = "wave",
) {
  const {x, y} = center;
  p.rect(x - size * 0.3, y - size * 0.3, size * 0.6, size * 0.6, 0, "white");
  const point = (a: number, b: number) =>
    horizontal ? [x + a * size, y + b * size].join(",") : [x - b * size, y + a * size].join(",");
  for (const t of [-0.154, 0.154]) {
    if (style === "slashes") p.path("M" + point(t + 0.18, -0.5) + "L" + point(t - 0.18, 0.5), sw);
    else
      p.path(
        "M" + point(t, -0.5) + "C" + point(t + 0.45, -0.07) + " " + point(t - 0.45, 0.07) + " " + point(t, 0.5),
        sw,
      );
  }
}
export function statePath(m: StatePathMark) {
  const {axes, points, paths, guides, fs} = stateLayout(m);
  const p = new DiagramPainter(m.strokeWidth ?? 2.32);
  const origin = {x: 0, y: 0};
  for (const {axis, tip, horizontal, gap} of axes) {
    const weight = axis.strokeWidth ?? 1.08,
      head = axis.headSize ?? fs * 0.56;
    p.arrow(origin, tip, weight, head, head * 0.65);
    if (gap) axisBreak(p, gap, horizontal, axis.breakSize ?? fs * 0.47, weight);
    offsetLabel(
      p,
      axis.title,
      tip,
      fs * 0.88,
      horizontal ? -fs * 0.73 : -fs * 1.12,
      horizontal ? fs * 0.72 : fs * 0.47,
    );
  }
  offsetLabel(p, m.origin, origin, fs, -fs * 0.47, fs * 0.51);
  for (const {point, p: q, footX, footY} of points) {
    for (const [g, foot, vertical] of [
      [point.xGuide, footX, true],
      [point.yGuide, footY, false],
    ] as const) {
      if (!g) continue;
      p.path(
        "M" + [foot.x, foot.y] + "L" + [q.x, q.y],
        g.strokeWidth ?? 0.9,
        undefined,
        "black",
        "butt",
        g.dash ?? [4.6, 2.52],
      );
      offsetLabel(p, g.label, foot, fs, vertical ? 0 : -fs * 0.7, vertical ? fs * 0.79 : 0);
    }
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const curve of paths) paintDirectedCurve(p, curve, fs);
  for (const {point, p: q} of points) {
    const r = point.dot ?? m.dot ?? fs * 0.163;
    if (r) p.circle(q.x, q.y, r, 0, "black");
    offsetLabel(p, point.label, q, fs, 0, -fs * 0.74);
  }
  p.annotate(m.annotations, 1);
  return p.group(m);
}
