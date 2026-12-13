import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {spinLayout} from "./spin-geometry.js";
import type {OrbitalBoxesMark} from "./spin-types.js";

export function orbitalBoxes(m: OrbitalBoxesMark) {
  const {w, h, head, groups, fs, sw} = spinLayout(m),
    p = new DiagramPainter(sw);
  for (const {g, mid, left, width, boxes} of groups) {
    p.rect(left, -h / 2, width, h);
    for (const {x, j, spins} of boxes) {
      if (j) p.line(x - w / 2, -h / 2, x - w / 2, h / 2);
      for (const t of spins) p.arrow(t.a, t.b, m.spinWidth ?? sw * 1.28, head, t.tip);
    }
    offsetLabel(p, g.label, mid, fs, 0, -h / 2 - fs * 0.74);
  }
  offsetLabel(p, m.label, {x: 0, y: 0}, fs, -fs * 1.34, 0);
  p.annotate(m.annotations);
  return p.group(m);
}
