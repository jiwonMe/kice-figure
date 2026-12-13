import {DiagramPainter} from "./diagram.js";
import {offsetLabel} from "./diagram-label.js";
import {inkPattern} from "./diagram-pattern.js";
import {strataLayout} from "./strata-geometry.js";
import type {StrataMark} from "./strata-types.js";

export function strata(m: StrataMark) {
  const {sections, contacts, pieces, outline, sides, fs, sw} = strataLayout(m);
  const p = new DiagramPainter(sw),
    stroke = m.stroke ?? "black";
  function face(target: DiagramPainter, d: string, source: (typeof sections)[number], radius = source.radius) {
    const {bed, origin} = source;
    target.path(d, 0, bed.fill ?? "white");
    if (bed.pattern) inkPattern(target, d, bed.pattern, origin, radius);
  }
  for (const section of sections) face(p, section.d, section);
  function line(i: number) {
    const {profile, d} = contacts[i];
    const weight = profile.strokeWidth ?? sw;
    if (weight > 0) p.path(d, weight, undefined, profile.stroke ?? stroke, "butt", profile.dash);
  }
  for (let i = 1; i < contacts.length - 1; i++) line(i);
  if (pieces.length) {
    const q = new DiagramPainter(sw);
    for (const {source, f, d, rx, ry} of pieces) {
      const {origin} = source;
      const radius = Math.max(source.radius, Math.hypot(f.x - origin.x, f.y - origin.y) + Math.max(rx, ry));
      face(q, d, source, radius);
      if (f.strokeWidth !== 0) q.path(d, f.strokeWidth ?? sw, undefined, f.stroke ?? stroke);
    }
    p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(outline)}}, marks: q.marks});
  }
  p.path(sides, sw, undefined, stroke, "square");
  line(0);
  line(contacts.length - 1);
  for (const {bed, center} of sections) offsetLabel(p, bed.label, center, fs);
  p.annotate(m.annotations);
  return p.group(m);
}
