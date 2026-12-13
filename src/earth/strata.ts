import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {strataLayout} from "./strata-geometry.js";
import type {StrataMark} from "./strata-types.js";

export function strata(m: StrataMark) {
  const {sections, contacts, pieces, bodies, outline, sides, fs, sw, fault, lines} = strataLayout(m);
  const p = new DiagramPainter(sw),
    stroke = m.stroke ?? "black";
  function face(target: DiagramPainter, d: string, source: (typeof sections)[number], radius = source.radius) {
    const {bed, origin} = source;
    target.path(d, 0, bed.fill ?? "white");
    if (bed.pattern) inkPattern(target, d, bed.pattern, origin, radius);
  }
  function clipped(clip: string | undefined, draw: (q: DiagramPainter) => void, target = p) {
    if (!clip) return draw(target);
    const q = new DiagramPainter(sw);
    draw(q);
    if (q.marks.length)
      target.marks.push({type: "group", clip: {path: {signal: JSON.stringify(clip)}}, marks: q.marks});
  }
  for (const [i, section] of sections.entries())
    for (const {d, offset, clip} of section.faces) {
      const extra =
        fault && ((i === fault.first && offset > 0) || (i === fault.last && offset < 0)) ? Math.abs(offset) : 0;
      const dx = offset ? (fault?.dx ?? 0) : 0;
      const continuous = offset && section.bed.continuousPattern;
      const source =
        offset && !continuous
          ? {...section, origin: {x: section.origin.x + dx, y: section.origin.y + offset}}
          : section;
      clipped(clip, (q) => face(q, d, source, section.radius + (continuous ? Math.abs(offset) : extra) + Math.abs(dx)));
    }
  function line(i: number, target = p) {
    const {profile} = contacts[i];
    const weight = profile.strokeWidth ?? sw;
    if (weight > 0)
      for (const {d, clip} of lines[i])
        clipped(clip, (q) => q.path(d, weight, undefined, profile.stroke ?? stroke, "butt", profile.dash), target);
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
  function bodiesAt(before: boolean) {
    for (const {spec, faces, center, radius, first, last, source} of bodies) {
      if (!!spec.faulted !== before) continue;
      for (const {clip, outer, d, stroke: edges, offset, run} of faces) {
        // Joined conduits share the pattern coordinate system of the overlying
        // bed. Erase the contact underneath the neck, including its upper half.
        const origin = {x: center.x + run, y: center.y + offset};
        const linkedRadius = source
          ? radius + Math.hypot(origin.x - source.origin.x, origin.y - source.origin.y)
          : radius;
        if (source)
          clipped(outer, (target) =>
            clipped(
              d,
              (q) => {
                for (const edge of lines[first]) {
                  const width = contacts[first].profile.strokeWidth ?? sw;
                  if (width > 0)
                    clipped(
                      edge.clip,
                      (k) => k.path(edge.d, width + 1, undefined, source.bed.fill ?? "white", "butt"),
                      q,
                    );
                }
              },
              target,
            ),
          );
        clipped(outer, (target) =>
          clipped(
            clip,
            (q) => {
              if (source) face(q, d, source, linkedRadius);
              else {
                q.path(d, 0, spec.fill ?? "white");
                if (spec.pattern) inkPattern(q, d, spec.pattern, origin, radius);
              }
              if (spec.strokeWidth !== 0) q.path(edges, spec.strokeWidth ?? sw, undefined, spec.stroke ?? stroke);
            },
            target,
          ),
        );
        // Restore only the two contact segments painted over by this body.
        clipped(outer, (target) =>
          clipped(
            d,
            (q) => {
              if (first > 0 && !source) line(first, q);
              if (last + 1 < contacts.length - 1) line(last + 1, q);
            },
            target,
          ),
        );
      }
    }
  }
  bodiesAt(true);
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
  bodiesAt(false);
  p.path(sides, sw, undefined, stroke, "square");
  line(0);
  line(contacts.length - 1);
  for (const {bed, center} of sections) offsetLabel(p, bed.label, center, fs);
  for (const {spec, anchor} of bodies) offsetLabel(p, spec.label, anchor, fs);
  if (fault) {
    offsetLabel(p, fault.f.label, fault.start, fs, 0, -fs * 0.66);
    offsetLabel(p, fault.f.endLabel, fault.end, fs, fs * 0.45, fs * 0.62);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
