import {withTextOrigin} from "../print/text-source.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {labelBox, offsetLabel} from "../graphics/diagram-label.js";
import {radialLayout, circleArc, radialPoint} from "./radial-geometry.js";
import {curvedArrow} from "../graphics/diagram-guides.js";
import {polyline} from "../graphics/projected.js";
import type {RadialDiagramMark} from "./radial-types.js";

export function radialDiagram(m: RadialDiagramMark) {
  const {fs, sw, bands, r, hole, start, sweep, guides} = radialLayout(m);
  const p = new DiagramPainter(sw);
  for (const {slices} of bands)
    for (const {s, path, outer} of slices) {
      if (s.fill) p.path(path, 0, s.fill);
      if (s.pattern) inkPattern(p, path, s.pattern, {x: 0, y: 0}, outer);
    }
  if (sw) {
    for (const {slices, inner, outer} of bands) {
      p.path(circleArc(outer, start, sweep));
      if (slices.length > 1 || sweep < 360)
        for (const {begin} of slices) p.path(polyline(radialPoint(inner, begin), radialPoint(outer, begin)));
      if (sweep < 360) p.path(polyline(radialPoint(inner, start + sweep), radialPoint(outer, start + sweep)));
    }
    if (hole && !m.cycle) p.path(circleArc(hole, start, sweep));
  }
  if (m.cycle)
    for (const {ribbon} of bands[0].slices)
      if (ribbon) p.path(ribbon, m.cycle.strokeWidth ?? 0.72, m.cycle.fill ?? "white");
  for (const {q, d, end, anchor, radius} of guides) {
    if (q.sweep && (q.strokeWidth ?? 1) > 0) p.path(d, q.strokeWidth ?? 1, undefined, "black", undefined, q.dash);
    if (q.arrow && q.sweep)
      curvedArrow(p, {id: "", rx: radius}, 90 - q.start - q.sweep, -Math.sign(q.sweep), q.headSize ?? fs * 0.49, 0, 0);
    if (q.dot) p.circle(end.x, end.y, q.dot, 0, "black");
    offsetLabel(p, q.label, anchor, fs);
  }
  for (const {slices} of bands)
    for (const {s, anchor, label} of slices) {
      if (!label) continue;
      if (s.label?.leader && s.label.elbow) {
        const {x, y, dx, width} = labelBox(label, anchor, fs);
        const inner = x - Math.sign(dx) * (width / 2 + 3);
        p.path(polyline(anchor, {x: inner - Math.sign(dx) * s.label.elbow, y}, {x: inner, y}), 0.81);
        offsetLabel(p, withTextOrigin(label, {...label, leader: false}), anchor, fs);
      } else offsetLabel(p, label, anchor, fs);
    }
  offsetLabel(p, m.center, {x: 0, y: 0}, fs);
  offsetLabel(p, m.caption, {x: 0, y: r}, fs, 0, fs * 0.95);
  p.annotate(m.annotations);
  return p.group(m);
}
