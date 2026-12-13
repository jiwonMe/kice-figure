import {withTextOrigin} from "../../print/text-source.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {offsetPoint} from "../../graphics/diagram-vector.js";
import {dimensionArrow} from "../../graphics/diagram-dimension.js";
import {curvedArrow} from "../../graphics/diagram-guides.js";
import {inductionLayout} from "./induction-geometry.js";
import type {InductionLoopMark} from "./induction-types.js";
import {polyline, xy} from "../../graphics/projected.js";

export function inductionLoop(m: InductionLoopMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 2.6);
  const {positions, fs} = inductionLayout(m);
  for (const {pose, outline, dimensions, marker, squares, callout, rotation, velocity, sensor} of positions) {
    for (const {a, b, start, end, normal, mid, spec: d, length} of dimensions) {
      const w = d.strokeWidth ?? 0.87,
        h = d.headSize ?? Math.min(length * 0.26, fs * 0.425);
      if (d.curved) {
        const control = offsetPoint(mid, normal, d.distance);
        p.path("M" + xy(a) + "Q" + xy(control) + " " + xy(b), w, undefined, "black", undefined, [5, 3]);
      } else {
        const ext = d.extension ?? fs * 0.27;
        for (const q of [start, end]) p.path(polyline(offsetPoint(q, normal, -ext), offsetPoint(q, normal, ext)), w);
        dimensionArrow(p, start, end, length, d.label, fs, w, h);
      }
      offsetLabel(p, d.curved && d.label ? withTextOrigin(d.label, {haloWidth: 5, ...d.label}) : d.label, mid, fs);
    }
    p.path(outline, p.strokeWidth, undefined, "black", undefined, pose.dash);
    if (m.coreWidth) p.path(outline, m.coreWidth, undefined, m.fill ?? "white", undefined, pose.dash);
    for (const square of squares) p.path(square.d, 0.98);
    if (sensor) {
      const {spec: s, d, divider, name, anchor} = sensor;
      p.path(d, 1.26, "white", "black", undefined, pose.dash);
      p.path(divider, 1.26, undefined, "black", undefined, pose.dash);
      p.text(name.x, name.y, s.text, {fontSize: fs}, s);
      if (!pose.dash) offsetLabel(p, s.label, anchor, fs, 0, -fs * 1.4);
    }
    if (marker && pose.marker) {
      const r = pose.marker.radius ?? fs * 0.158;
      if (r) p.circle(marker.x, marker.y, r, 0, "black");
      offsetLabel(p, pose.marker.label, marker, fs, -fs * 0.59, 0);
    }
    if (callout) offsetLabel(p, pose.callout!.label, callout, fs, 0, -fs * 1.4);
    if (velocity) {
      const {start, end, mid, spec: v} = velocity;
      const h = v.headSize ?? fs * 0.48;
      p.arrow(start, end, v.strokeWidth ?? 1.67, h, h * 0.735);
      offsetLabel(p, v.label, mid, fs, 0, -fs * 0.57);
    }
    if (rotation) {
      const {spec: r, mid} = rotation;
      curvedArrow(
        p,
        {id: "", cx: pose.x, cy: pose.y, rx: r.radius},
        r.start + r.sweep,
        Math.sign(r.sweep),
        r.headSize ?? fs * 0.41,
        0,
        r.strokeWidth ?? 1.03,
        Math.abs(r.sweep),
      );
      offsetLabel(p, r.label, mid, fs, 0, -fs * 0.65);
    }
  }
  p.annotate(m.annotations);
  return p.group(m);
}
