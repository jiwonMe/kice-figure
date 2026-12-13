import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {cloudSamples, cloudLayout} from "./cloud-geometry.js";
import type {PointCloudMark} from "./cloud-types.js";

/** Batch the dots by print radius. Even a dense sample is one path per radius. */
export function pointCloud(m: PointCloudMark) {
  const {fs, sw, dot, layers, axes, caption} = cloudLayout(m);
  const p = new DiagramPainter(sw);
  let total = 0;
  for (const g of layers) {
    total += g.count;
    if (total > 100000) throw Error("Point cloud exceeds 100000 samples");
    const {q} = g,
      paths = new Map<number, string>();
    for (const [u, v, r = 1] of cloudSamples(q)) {
      const pt = g.at(u, v),
        radius = (q.dot ?? dot) * r;
      const start = "M" + +pt.x.toFixed(3) + "," + +pt.y.toFixed(3);
      paths.set(radius, (paths.get(radius) ?? "") + start + "h.001");
    }
    for (const [r, d] of paths) p.path(d, 2 * r, undefined, q.fill ?? "black", "round");
  }
  for (const {q, a, b, head, normal} of axes) {
    p.arrow(a, b, q.strokeWidth ?? sw, head, head * 0.65);
    offsetLabel(p, q.label, b, fs, normal.x, normal.y);
  }
  for (const {q, label} of layers) offsetLabel(p, q.label, label, fs, 0, fs * 0.8);
  offsetLabel(p, m.caption, caption, fs, 0, fs * 0.89);
  p.annotate(m.annotations);
  return p.group(m);
}
