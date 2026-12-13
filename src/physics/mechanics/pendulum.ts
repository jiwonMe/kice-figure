import {withTextOrigin} from "../../print/text-source.js";
import type {PendulumMark} from "./pendulum-types.js";
import {pendulumLayout} from "./pendulum-geometry.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {curvedArrow, highlight} from "../../graphics/diagram-guides.js";
import {polyline, ellipse} from "../../graphics/projected.js";

export function pendulum(m: PendulumMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1.22);
  const {origin, positions, vertical, fs, arc, heights} = pendulumLayout(m);
  if (vertical) {
    const {spec: v, tip, square} = vertical;
    p.path(polyline(origin, tip), v.strokeWidth ?? 0.96, undefined, "black", undefined, v.dash ?? [4, 3]);
    if (square) p.path(square, v.strokeWidth ?? 0.96);
  }
  if (arc?.d) {
    const {spec: a, radius: r, end, sweep} = arc,
      w = a.strokeWidth ?? 0.94;
    p.path(arc.d, w, undefined, "black", undefined, a.dash ?? (a.arrow ? undefined : [4, 3]));
    if (a.arrow)
      curvedArrow(p, {id: "", cx: 0, cy: 0, rx: r}, end - 90, Math.sign(sweep), a.headSize ?? fs * 0.48, 0, w);
  }
  for (const {spec: q, measure, indicator, rope} of positions) {
    p.path(
      rope,
      q.ropeWidth ?? p.strokeWidth,
      undefined,
      "black",
      undefined,
      q.ropeDash ?? (q.ghost ? [5.4, 3.2] : undefined),
    );
    if (measure) {
      const {spec: d, mid} = measure;
      p.path(measure.d, d.strokeWidth ?? 0.92, undefined, "black", undefined, d.dash ?? [4, 2.6]);
      if (d.label) offsetLabel(p, withTextOrigin(d.label, {haloWidth: 5, ...d.label}), mid, fs);
    }
    if (indicator) {
      const {spec: d, mid} = indicator;
      p.path(indicator.d, d.strokeWidth ?? 0.93);
      offsetLabel(p, d.label, mid, fs, 0, fs * 0.72);
    }
  }
  for (const {spec: h, from, to, a, b, mid, length} of heights) {
    const w = h.strokeWidth ?? 0.92,
      head = h.headSize ?? fs * 0.39;
    for (const q of [from, to])
      if (Math.abs(h.x - q.x) > 0.001) {
        p.path(
          polyline(q, {x: h.x + Math.sign(h.x - q.x) * (h.extension ?? fs * 0.32), y: q.y}),
          w * 0.85,
          undefined,
          "black",
          undefined,
          h.dash ?? [4.4, 3],
        );
      }
    if (length > 1e-6) {
      if (h.outside) {
        const dir = Math.sign(b.y - a.y);
        p.arrow({x: h.x, y: a.y - dir * h.outside}, a, w, head, head * 0.68);
        p.arrow({x: h.x, y: b.y + dir * h.outside}, b, w, head, head * 0.68);
      } else p.arrow(a, b, w, head, head * 0.68, true);
    }
    offsetLabel(p, h.label, mid, fs, fs * 0.62, 0);
  }
  for (const {spec: q, bob, r} of positions) {
    const fill = q.shaded ? highlight : (q.fill ?? "white");
    p.path(
      ellipse(bob, r, r),
      q.strokeWidth ?? p.strokeWidth,
      fill,
      "black",
      undefined,
      q.dash ?? (q.ghost ? [4.1, 2.65] : undefined),
    );
    if (q.dot) p.circle(bob.x, bob.y, q.dot, 0, "black");
    offsetLabel(p, q.label, bob, fs, 0, r + fs * 0.59, r);
    offsetLabel(p, q.caption, bob, fs, 0, -r - fs * 0.59, r);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
