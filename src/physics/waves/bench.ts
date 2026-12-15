import {DiagramPainter} from "../../graphics/diagram.js";
import {paintFringe} from "./fringe.js";
import {benchLayout, stripPosition, benchShape, type BenchBox} from "./bench-geometry.js";
import {apparatus, opticalRail} from "./bench-apparatus.js";
import {diagramGuide} from "../../graphics/diagram-guides.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import type {OpticalBenchMark} from "./bench-types.js";

function arrow(p: DiagramPainter, b: BenchBox) {
  const {part} = b;
  const outline = part.kind === "image";
  if (b.height)
    p.path(
      benchShape(b),
      part.strokeWidth ?? (outline ? 1.12 : 0),
      part.fill ?? (outline ? "white" : "#505050"),
      "black",
      undefined,
      part.dash,
    );
}
export function opticalBench(m: OpticalBenchMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1.12);
  const {fs, parts, guides, construction} = benchLayout(m);
  const {axis, length} = m;
  if (m.rail) opticalRail(p, m.rail, length, fs, parts);
  if (!(axis?.hidden ?? !!m.rail)) {
    if (axis?.head) p.arrow({x: 0, y: 0}, {x: length, y: 0}, p.strokeWidth, axis.head, axis.head * 0.55);
    else p.line(0, 0, length, 0);
    offsetLabel(p, axis?.label, {x: 0, y: 0}, fs * 0.87, -fs * 1.04, 0);
  }
  for (const b of parts) {
    const {part, x, y, top, bottom} = b;
    if (b.arrow) arrow(p, b);
    else if (part.kind === "lens" && !m.rail) {
      p.path(benchShape(b), part.strokeWidth ?? 1, part.fill);
      const side = part.centerLine;
      if (side)
        p.path(
          "M" + [x, side === "below" ? y : top] + "V" + (side === "above" ? y : bottom),
          0.95,
          undefined,
          "black",
          undefined,
          part.dash ?? [4, 3],
        );
    } else if (part.kind !== "point") apparatus(p, b, m.rail, fs);
    if (part.pattern) {
      const pos = stripPosition(b);
      paintFringe(p, part.pattern, true, pos.x, pos.y, fs);
    }
    if (part.tick) p.line(x, y - part.tick / 2, x, y + part.tick / 2, part.strokeWidth ?? 1.1);
  }
  if (construction) {
    if (m.construction?.showRays !== false)
      for (const {a, b, extension} of construction.lines)
        diagramGuide(p, {from: a, to: b, ...(extension && {dash: [5, 3]})}, a, b, fs);
    if (m.construction?.showFoci !== false)
      for (const pt of [construction.left, construction.right]) p.circle(pt.x, pt.y, fs * 0.12, 0, "black");
    if (m.construction?.showImage !== false && construction.visible && construction.image) {
      const b = construction.image;
      arrow(p, b);
      offsetLabel(p, b.part.label, b.tip, fs, 0, -Math.sign(b.height) * fs * 0.7);
    }
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const b of parts) {
    const {part, x, y} = b;
    if (part.dot) p.circle(x, y, part.dot, 0, "black");
    offsetLabel(p, part.label, b.base, fs, 0, b.bottom - y + fs * 0.68);
    offsetLabel(p, part.axisLabel, {x, y: 0}, fs, 0, fs * 0.72);
  }
  p.annotate(m.annotations, 1);
  return p.group(m);
}
