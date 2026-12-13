import type {FringePatternMark, FringeStrip} from "./fringe-types.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {fringeLayout, fringeGradient, sampleLayout} from "./fringe-geometry.js";
import {offsetLabel} from "../../graphics/diagram-label.js";

export function paintFringe(p: DiagramPainter, m: FringeStrip, vertical: boolean, x: number, y: number, fs: number) {
  const {dimension} = fringeLayout(m, vertical, x, y);
  p.marks.push({
    type: "rect",
    encode: {
      update: {
        x: {value: x},
        y: {value: y},
        width: {value: m.width},
        height: {value: m.height},
        fill: {value: fringeGradient(m, vertical)},
      },
    },
  });
  if (m.measure && dimension) {
    const {a, b, lines, mid} = dimension;
    for (const l of lines)
      p.path("M" + [l.a.x, l.a.y] + "L" + [l.b.x, l.b.y], 0.95, undefined, "black", undefined, m.measure.dash);
    const h = m.measure.headSize ?? fs * 0.45;
    p.arrow(a, b, 1, h, h * 0.65, true);
    const label = m.measure.label;
    if (label && !label.dx && !label.dy) p.rect(mid.x - fs * 0.32, mid.y - fs * 0.48, fs * 0.64, fs * 0.96, 0, "white");
    offsetLabel(p, label, mid, fs);
  }
}
export function fringePattern(m: FringePatternMark) {
  const p = new DiagramPainter(1),
    fs = m.fontSize ?? 26;
  const {samples, center} = sampleLayout(m);
  paintFringe(p, m, !!m.vertical, 0, 0, fs);
  for (const {sample: t, p: b} of samples) {
    p.circle(b.x, b.y, t.dot ?? fs * 0.16, 0, t.fill ?? "black");
    const label = t.label;
    if (t.halo && label)
      p.text(
        b.x + (label.dx ?? 0),
        b.y + (label.dy ?? -fs * 0.78),
        label.text,
        {
          fontSize: label.fontSize ?? fs,
          haloWidth: t.halo,
        },
        label,
      );
    else offsetLabel(p, label, b, fs, 0, -fs * 0.78);
  }
  offsetLabel(p, m.title, center, fs, 0, -m.height / 2 - fs * 0.7);
  p.annotate(m.annotations, 1);
  return p.group(m);
}
