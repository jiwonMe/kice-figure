import type {NumberLineMark} from "./number-line-types.js";
import {numberLineLayout} from "./number-line-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {polyline} from "../graphics/projected.js";
export function numberLine(m: NumberLineMark) {
  const {p, at, fs, sw, points, spans, end, titleDelta, origin, originDelta} = numberLineLayout(m);
  const ink = new DiagramPainter(sw);
  const line = (a: DiagramPoint, b: DiagramPoint, w = sw, dash?: number[]) =>
    ink.path(polyline(a, b), w, undefined, "black", undefined, dash);
  const marker = (q: DiagramPoint, kind: string, r: number, w: number) => {
    if (kind === "none") return;
    ink.circle(q.x, q.y, r, kind === "open" ? w : 0, kind === "open" ? "white" : "black");
  };
  const head = m.headSize ?? fs * 0.65;
  const root = p(0);
  if (m.arrow === "none") line(root, end);
  else ink.arrow(root, end, sw, head, head * 0.79, m.arrow === "both");
  if (m.cap) line(p(0, -m.cap / 2), p(0, m.cap / 2));
  for (const {point, kind, a, b, center, size, mark} of points) {
    if (!mark) line(a, b, point.strokeWidth ?? sw);
    else marker(center, kind, size, point.strokeWidth ?? sw);
  }
  for (const {span, center, a, b, left, right, h, sign, kind, connectors, delta} of spans) {
    const {from, to, offset} = span,
      w = span.strokeWidth ?? sw;
    for (const q of connectors ?? []) line(q.a, q.b, w, span.zoom?.dash ?? [4, 2.7]);
    if (kind === "box") {
      ink.rect(
        Math.min(left.x, right.x),
        Math.min(left.y, right.y),
        Math.abs(right.x - left.x),
        Math.abs(right.y - left.y),
        w,
        span.fill ?? "white",
      );
    } else if (kind === "bars") {
      line(left, at(to, offset - h / 2), w);
      line(at(from, offset + h / 2), right, w);
    } else if (kind === "interval") {
      line(a, b, w);
      marker(a, span.start ?? "dot", h / 2, w);
      marker(b, span.end ?? "open", h / 2, w);
    } else if (kind === "arrows") ink.arrow(a, b, w, h, h * 0.62, true);
    else {
      const v = offset + sign * h;
      ink.path(polyline(a, at(from, v), at(to, v), b), w);
    }
    offsetLabel(ink, span.label, center, fs, delta.x, delta.y);
  }
  for (const {label, center, delta} of points) offsetLabel(ink, label, center, fs, delta.x, delta.y);
  offsetLabel(ink, m.title, end, fs, titleDelta.x, titleDelta.y);
  offsetLabel(ink, origin, root, fs, originDelta.x, originDelta.y);
  ink.annotate(m.annotations, 1);
  return ink.group(m);
}
