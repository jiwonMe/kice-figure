import type {OffsetLabel} from "./diagram-label.js";
import {between} from "./diagram-vector.js";
import type {DiagramPainter} from "./diagram.js";
import type {DiagramPoint} from "./diagram-types.js";
import {printLabelWidth} from "./typography.js";
import {diagramText} from "./diagram-text.js";

/** Projection lines and a dimension arrow follow the endpoints of the measured interval. */
export interface Dimension {
  axis?: "x" | "y";
  /** Local y for a horizontal measurement, x for a vertical one. */
  baseline: number;
  label?: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
  strokeWidth?: number;
  headSize?: number;
  dash?: number[];
  extension?: number;
  gap?: number;
}
export function dimensionEnds(a: DiagramPoint, b: DiagramPoint, d: Dimension) {
  const vertical = d.axis === "y",
    base = d.baseline;
  const project = (pt: DiagramPoint) => (vertical ? {x: base, y: pt.y} : {x: pt.x, y: base});
  const start = project(a),
    end = project(b);
  return {start, end, x: (start.x + end.x) / 2, y: (start.y + end.y) / 2, vertical};
}
export function dimension(
  p: DiagramPainter,
  a: DiagramPoint,
  b: DiagramPoint,
  d: Dimension,
  size: number,
  source?: OffsetLabel,
) {
  const {start, end, x, y, vertical} = dimensionEnds(a, b, d);
  const fs = d.fontSize ?? size,
    sw = d.strokeWidth ?? 1,
    head = d.headSize ?? size * 0.47;
  for (const point of [a, b]) {
    const dx = vertical ? d.baseline - point.x : 0,
      dy = vertical ? 0 : d.baseline - point.y;
    if (dx || dy) {
      const gap = d.extension ?? size * 0.25;
      p.path(
        "M" + point.x + "," + point.y + "l" + (dx + Math.sign(dx) * gap) + "," + (dy + Math.sign(dy) * gap),
        sw * 0.8,
        undefined,
        "black",
        undefined,
        d.dash,
      );
    }
  }
  if (start.x !== end.x || start.y !== end.y) p.arrow(start, end, sw, head, head * 0.65, true);
  if (d.label) {
    const dx = d.dx ?? (vertical ? -fs : 0),
      dy = d.dy ?? (vertical ? 0 : fs * 0.85);
    if (d.gap) {
      const gap = Math.min(d.gap, Math.hypot(a.x - b.x, a.y - b.y));
      if (vertical) p.rect(x - sw * 2, y - gap / 2, sw * 4, gap, 0, "white");
      else p.rect(x - gap / 2, y - sw * 2, gap, sw * 4, 0, "white");
    } else if (Math.abs(vertical ? dx : dy) < fs * 0.25) {
      const w = printLabelWidth(d.label, fs) + fs * 0.34;
      p.rect(x + dx - w / 2, y + dy - fs * 0.55, w, fs * 1.1, 0, "white");
    }
    p.label(source ?? d, source ? "text" : "label", () => diagramText(p, x + dx, y + dy, d.label!, fs));
  }
}

/** Leave the region's original fill visible in a dimension label gap. */
export function dimensionArrow(
  p: DiagramPainter,
  start: DiagramPoint,
  end: DiagramPoint,
  length: number,
  label: OffsetLabel | undefined,
  fs: number,
  w: number,
  h: number,
) {
  const size = label?.fontSize ?? fs;
  const onLine = !label?.dx && !label?.dy && label;
  const gap = onLine
    ? Math.min(0.43, (size * Array.from(label!.text.replace(/\*/g, "")).length * 0.28 + 3) / length)
    : 0;
  if (!gap) p.arrow(start, end, w, h, h * 0.63, true);
  else {
    p.arrow(between(start, end, 0.5 - gap), start, w, h, h * 0.63);
    p.arrow(between(start, end, 0.5 + gap), end, w, h, h * 0.63);
  }
}
