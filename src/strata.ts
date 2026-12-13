import {DiagramPainter} from "./diagram.js";
import {offsetLabel} from "./diagram-label.js";
import {inkPattern} from "./diagram-pattern.js";
import {strataLayout} from "./strata-geometry.js";
import type {StrataMark} from "./strata-types.js";

export function strata(m: StrataMark) {
  const {sections, contacts, pieces, outline, sides, fs, sw, fault, lines} = strataLayout(m);
  const p = new DiagramPainter(sw),
    stroke = m.stroke ?? "black";
  function face(target: DiagramPainter, d: string, source: (typeof sections)[number], radius = source.radius) {
    const {bed, origin} = source;
    target.path(d, 0, bed.fill ?? "white");
    if (bed.pattern) inkPattern(target, d, bed.pattern, origin, radius);
  }
  function clipped(clip: string | undefined, draw: (q: DiagramPainter) => void) {
    if (!clip) return draw(p);
    const q = new DiagramPainter(sw);
    draw(q);
    if (q.marks.length) p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(clip)}}, marks: q.marks});
  }
  for (const [i, section] of sections.entries())
    for (const {d, offset, clip} of section.faces) {
      const extra =
        fault && ((i === fault.first && offset > 0) || (i === fault.last && offset < 0)) ? Math.abs(offset) : 0;
      const source = offset ? {...section, origin: {...section.origin, y: section.origin.y + offset}} : section;
      clipped(clip, (q) => face(q, d, source, section.radius + extra));
    }
  function line(i: number) {
    const {profile} = contacts[i];
    const weight = profile.strokeWidth ?? sw;
    if (weight > 0)
      for (const {d, clip} of lines[i])
        clipped(clip, (q) => q.path(d, weight, undefined, profile.stroke ?? stroke, "butt", profile.dash));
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
  if (fault) {
    const {f, start, end, arrow, dy, len} = fault;
    const color = f.stroke ?? stroke;
    p.path("M" + [start.x, start.y] + "L" + [end.x, end.y], f.strokeWidth ?? sw * 2, undefined, color, "butt", f.dash);
    if (f.arrows && dy) {
      const r = Math.min(fs * 0.59, len * 0.15);
      for (const side of [-1, 1]) {
        const sign = Math.sign(dy) * side;
        p.arrow(arrow(side, -sign, r), arrow(side, sign, r), sw * 1.4, r * 0.59, r * 0.44, false, color);
      }
    }
  }
  p.path(sides, sw, undefined, stroke, "square");
  line(0);
  line(contacts.length - 1);
  for (const {bed, center} of sections) offsetLabel(p, bed.label, center, fs);
  if (fault) {
    offsetLabel(p, fault.f.label, fault.start, fs, 0, -fs * 0.66);
    offsetLabel(p, fault.f.endLabel, fault.end, fs, fs * 0.45, fs * 0.62);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
