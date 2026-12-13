import {DiagramPainter} from "../../graphics/diagram.js";
import {fluxLayout} from "./flux-geometry.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {polygon} from "../../graphics/projected.js";
import {paintDirectedCurve} from "../../drawing/directed-curve.js";
import type {FieldLinesMark} from "./flux-types.js";

export function fieldLines(m: FieldLinesMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1);
  const {frame, families, poles, fs} = fluxLayout(m);
  for (const family of families) for (const curve of family) paintDirectedCurve(p, curve, fs, curve.reverse);
  const sw = m.poleStrokeWidth ?? p.strokeWidth;
  if (m.frame !== false) p.path(polygon(...frame), sw);
  for (const {pole, d, center} of poles) {
    p.path(d, sw, pole?.fill ?? "white");
    offsetLabel(p, pole?.label, center, fs);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
