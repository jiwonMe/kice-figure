import {contourColors, radialColors, sampleGradient, type ColorStop} from "./gradient.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import type {LinearGradient, RadialGradient} from "vega";
import type {ContourDrawingMark} from "./contour-types.js";
import {curvePath} from "../graphics/cubic.js";
import {contourLayout} from "./contour-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";

function gradient(stops: ColorStop[], angle = -90, radialStart?: number): LinearGradient | RadialGradient {
  if (radialStart !== undefined)
    return {
      gradient: "radial",
      x1: 0.5,
      y1: 0.5,
      r1: 0,
      x2: 0.5,
      y2: 0.5,
      r2: 0.5,
      stops: radialColors(stops, radialStart),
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
    stops,
  };
}
export function contourDrawing(m: ContourDrawingMark) {
  const {shapes, fs} = contourLayout(m),
    p = new DiagramPainter(m.strokeWidth ?? 1.1);
  for (const {shape: s, d, center, follows, width, height} of shapes) {
    const stops = contourColors(s);
    const pattern = (target: DiagramPainter) => {
      if (s.pattern) inkPattern(target, d, s.pattern, center, Math.hypot(width, height) / 2);
    };
    if (follows && s.fill && s.endFill && s.radialStart !== undefined) {
      const painter = new DiagramPainter(p.strokeWidth);
      painter.path(d, 0, s.endFill, undefined, undefined, undefined, s.fillOpacity);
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
        if (s.colorStops?.length) painter.path(curvePath(loop) + "Z", 0, sampleGradient(stops, 1 - i / steps));
        else painter.path(curvePath(loop) + "Z", 0, s.fill, "black", undefined, undefined, 1 / (steps - i + 1));
      }
      pattern(painter);
      painter.path(
        d,
        s.strokeWidth ?? p.strokeWidth,
        undefined,
        s.stroke ?? "black",
        s.strokeCap ?? "round",
        s.dash,
        undefined,
        s,
      );
      const group = painter.group({x: 0, y: 0});
      if (s.opacity !== undefined) group.encode!.update!.opacity = {value: s.opacity};
      p.marks.push(group);
      continue;
    }
    const fill = s.fill && s.endFill ? gradient(stops, s.angle, s.radialStart) : s.fill;
    if (s.pattern) {
      const painter = new DiagramPainter(p.strokeWidth);
      if (fill) painter.path(d, 0, fill, undefined, undefined, undefined, s.fillOpacity);
      pattern(painter);
      if ((s.strokeWidth ?? p.strokeWidth) > 0)
        painter.path(
          d,
          s.strokeWidth ?? p.strokeWidth,
          undefined,
          s.stroke ?? "black",
          s.strokeCap ?? "round",
          s.dash,
          undefined,
          s,
        );
      const group = painter.group({x: 0, y: 0});
      if (s.opacity !== undefined) group.encode!.update!.opacity = {value: s.opacity};
      p.marks.push(group);
    } else
      p.path(
        d,
        s.strokeWidth ?? p.strokeWidth,
        fill,
        s.stroke ?? "black",
        s.strokeCap ?? "round",
        s.dash,
        s.opacity,
        s,
      );
  }
  for (const {shape, center} of shapes) offsetLabel(p, shape.label, center, fs);
  p.annotate(m.annotations);
  return p.group(m);
}
