import type {LinearGradient, RadialGradient} from "vega";
import type {ContourDrawingMark} from "./contour-types.js";
import {curvePath} from "./cubic.js";
import {contourLayout} from "./contour-geometry.js";
import {DiagramPainter} from "./diagram.js";
import {offsetLabel} from "./diagram-label.js";

function gradient(fill: string, end: string, angle = -90, radialStart?: number): LinearGradient | RadialGradient {
  if (radialStart !== undefined)
    return {
      gradient: "radial",
      x1: 0.5,
      y1: 0.5,
      r1: 0,
      x2: 0.5,
      y2: 0.5,
      r2: 0.5,
      stops: [
        {offset: 0, color: fill},
        {offset: radialStart, color: fill},
        {offset: 1, color: end},
      ],
    };
  const a = (angle * Math.PI) / 180,
    dx = Math.cos(a) * 0.5,
    dy = -Math.sin(a) * 0.5;
  return {
    gradient: "linear",
    x1: 0.5 - dx,
    y1: 0.5 - dy,
    x2: 0.5 + dx,
    y2: 0.5 + dy,
    stops: [
      {offset: 0, color: fill},
      {offset: 1, color: end},
    ],
  };
}
export function contourDrawing(m: ContourDrawingMark) {
  const {shapes, fs} = contourLayout(m),
    p = new DiagramPainter(m.strokeWidth ?? 1.1);
  for (const {shape: s, d, center, follows, width, height} of shapes) {
    if (follows && s.fill && s.endFill && s.radialStart !== undefined) {
      const painter = new DiagramPainter(p.strokeWidth);
      painter.path(d, 0, s.endFill);
      const steps = Math.min(32, Math.max(4, Math.ceil(Math.min(width, height) * 0.5 * (1 - s.radialStart))));
      // Overlay progressively smaller paths. In each ring the accumulated
      // coverage of the centre colour increases by exactly 1/steps.
      for (let i = 1; i <= steps; i++) {
        const k = 1 - ((1 - s.radialStart) * (i - 0.5)) / steps;
        const loop = [...s.knots, s.knots[0]].map((q) => ({
          x: center.x + (q.x - center.x) * k,
          y: center.y + (q.y - center.y) * k,
          in: q.in && {x: q.in.x * k, y: q.in.y * k},
          out: q.out && {x: q.out.x * k, y: q.out.y * k},
        }));
        painter.path(curvePath(loop) + "Z", 0, s.fill, "black", undefined, undefined, 1 / (steps - i + 1));
      }
      painter.path(d, s.strokeWidth ?? p.strokeWidth, undefined, s.stroke ?? "black", "round", s.dash);
      const group = painter.group({x: 0, y: 0});
      if (s.opacity !== undefined) group.encode!.update!.opacity = {value: s.opacity};
      p.marks.push(group);
      continue;
    }
    const fill = s.fill && s.endFill ? gradient(s.fill, s.endFill, s.angle, s.radialStart) : s.fill;
    p.path(d, s.strokeWidth ?? p.strokeWidth, fill, s.stroke ?? "black", "round", s.dash, s.opacity);
  }
  for (const {shape, center} of shapes) offsetLabel(p, shape.label, center, fs);
  p.annotate(m.annotations);
  return p.group(m);
}
