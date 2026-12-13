import type {InclineTrackMark} from "./incline-types.js";
import {inclineLayout} from "./incline-geometry.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {diagramGuide, diagramAngle} from "../../graphics/diagram-guides.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {distance} from "../../graphics/routed-path.js";

export function inclineTrack(m: InclineTrackMark) {
  const {fs, sw, profile, wheels, bands, bodies, cords, stations, guides, angles} = inclineLayout(m);
  const p = new DiagramPainter(sw);
  for (const {d, band} of bands) if (d) p.path(d, 0, band.fill ?? "#aaa");
  p.path(profile.d, sw, undefined, "black", "butt", m.dash);
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {item, p: origin, a, b} of angles) diagramAngle(p, item, origin, a, b, fs);
  for (const {c, d} of cords) if (d) p.path(d, c.strokeWidth ?? sw, undefined, "black", "butt", c.dash);
  for (const b of bodies)
    if (b.tie && !b.q.hideThread && !cords.some(({c}) => c.from === b.id || c.to === b.id))
      p.line(b.tie.x, b.tie.y, b.top.x, b.top.y, sw);
  for (const {w, center: q, base, arm} of wheels) {
    const width = w.strokeWidth ?? sw * 0.78;
    p.circle(q.x, q.y, w.radius, width, w.fill ?? "#ccc");
    p.circle(q.x, q.y, w.radius * 0.73, width, "white");
    if (arm && distance(base, q) > 0) {
      p.path("M" + [base.x, base.y] + "L" + [q.x, q.y], arm + width * 2, undefined, "black", "round");
      p.path("M" + [base.x, base.y] + "L" + [q.x, q.y], arm, undefined, "white", "round");
    }
    if (w.pinRadius) p.circle(base.x, base.y, w.pinRadius, width, "#fff");
    p.circle(q.x, q.y, w.radius * 0.18, width, "#ccc");
    offsetLabel(p, w.label, q, fs, 0, -w.radius - fs * 0.7);
  }
  for (const {q, outline, center, height, arrow} of bodies) {
    p.path(outline, q.strokeWidth ?? sw, q.fill ?? "white", "black", "butt", q.dash);
    if (arrow && q.arrow) {
      const {a, b, head, mid} = arrow,
        t = q.arrow;
      if (distance(a, b) > 0.001)
        p.arrow(t.inward ? b : a, t.inward ? a : b, t.strokeWidth ?? sw * 1.45, head, head * 0.62);
      offsetLabel(p, t.label, mid, fs, 0, -fs * 0.7);
    }
    offsetLabel(p, q.label, center, fs);
    offsetLabel(p, q.caption, center, fs, 0, -height / 2 - fs * 0.68);
  }
  for (const {mid, c} of cords) offsetLabel(p, c.label, mid, fs, 0, -fs * 0.61);
  for (const {point, band, offset} of bands) offsetLabel(p, band.label, point, fs, offset.x, offset.y);
  for (const {a, s} of stations) if (s.radius !== 0) p.circle(a.x, a.y, s.radius ?? fs * 0.13, 0, "black");
  for (const {a, s, offset} of stations) offsetLabel(p, s.label, a, fs, offset.x, offset.y);
  p.annotate(m.annotations);
  return p.group(m);
}
