import type {ChromosomeSetMark} from "./chromosome-types.js";
import {chromosomeLayout} from "./chromosome-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import {polygon, polyline} from "../graphics/projected.js";

export function chromosomeSet(m: ChromosomeSetMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 0.94);
  const {items, fs, cell, poles} = chromosomeLayout(m);
  if (cell) p.path(cell.d, cell.spec.strokeWidth ?? 1.19, cell.spec.fill);
  const color = m.spindle?.stroke ?? "black";
  for (const {spec: s, angle, fibers, size: w} of poles) {
    const style = s.style ?? "centrioles";
    for (const f of fibers) p.path(f.line.path, m.spindle?.strokeWidth ?? 0.71, undefined, color);
    if (style === "centrioles") p.circle(s.x, s.y, w * 0.73, 0, "white");
    if (style === "none") continue;
    const radial = style === "rays",
      count = radial ? 20 : 6;
    for (let j = 0; j < count; j++) {
      const a = angle + (radial ? (360 * j) / count : 112 + (135 * j) / (count - 1));
      const a0 = offsetPoint(s, a, radial ? 0 : w * 0.71);
      const a1 = offsetPoint(s, a + (j % 2 ? 4 : -3), w * (radial ? 1 - (0.3 * (j % 3)) / 2 : 1.32));
      p.path(polyline(a0, a1), radial ? 0.58 : 0.83, undefined, color);
    }
    if (!radial)
      for (const side of [-1, 1]) {
        const a = angle + side * 44,
          c = offsetPoint(s, angle + side * 90, w * 0.31);
        const at = (x: number, y: number) => offsetPoint(offsetPoint(c, a, x * w), a - 90, y * w);
        p.path(polygon(at(-0.43, -0.15), at(0.43, -0.15), at(0.43, 0.15), at(-0.43, 0.15)), 0.9, "white");
      }
  }
  const notes: (() => void)[] = [];
  for (const item of items) {
    const {spec: q, center: c, radius} = item,
      w = q.strokeWidth ?? p.strokeWidth,
      fill = q.fill ?? "white";
    const centromere = (v: typeof c) => {
      if (radius) p.circle(v.x, v.y, radius, w, q.centerFill ?? (q.kind === "pair" ? "#aaa" : "white"));
    };
    if (item.kind === "pair") {
      for (const rod of item.rods) {
        p.path(rod.ends, w, fill);
        centromere(rod.center);
      }
      // More distal segments take precedence, independently of input order.
      const tips = item.loci.filter((l) => l.tip).sort((a, b) => Math.abs(a.y) - Math.abs(b.y));
      for (const l of tips) p.path(l.tip, w, l.spec.tipFill);
      for (const {spec: l, targets} of item.loci)
        for (const t of targets) {
          if (item.half || t.sign === -1) p.path(t.line, l.width ?? w);
          notes.push(() => offsetLabel(p, t.label, t.pos, fs, t.dx));
        }
    } else {
      for (const {outline, band} of item.arms) {
        p.path(outline, w, fill);
        if (band) {
          p.path(band.path, 0, band.spec.fill ?? "black");
          notes.push(() => offsetLabel(p, band.spec.label, band.pos, fs, 0, -fs * 0.68));
        }
      }
      centromere(c);
    }
    notes.push(() => offsetLabel(p, q.label, c, fs, 0, -item.extent - fs * 0.64));
  }
  for (const show of notes) show();
  offsetLabel(p, m.label, {x: 0, y: cell?.ry ?? 0}, fs, 0, fs * 0.76);
  p.annotate(m.annotations);
  return p.group(m);
}
