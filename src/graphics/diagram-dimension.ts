import type {OffsetLabel} from "./diagram-label.js";
import {between} from "./diagram-vector.js";
import type {DiagramPainter} from "./diagram.js";
import type {DiagramPoint} from "./diagram-types.js";
import {printLabelWidth} from "../print/typography.js";
import {diagramText} from "./diagram-text.js";

/** Projection lines and a dimension arrow follow the endpoints of the measured interval. */
export interface Dimension {
  axis?: "x" | "y" | "aligned";
  /** Local y for horizontal, x for vertical, signed perpendicular offset for aligned. */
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
export type DimensionAxis = NonNullable<Dimension["axis"]>;
export function dimensionBaseline(a: DiagramPoint, b: DiagramPoint, d: Partial<Dimension>, size: number) {
  return (
    d.baseline ??
    (d.axis === "aligned" ? size * 1.5 : d.axis === "y" ? Math.min(a.x, b.x) - size * 2 : Math.max(a.y, b.y) + size * 2)
  );
}
export function dimensionEnds(a: DiagramPoint, b: DiagramPoint, d: Dimension) {
  const vertical = d.axis === "y",
    aligned = d.axis === "aligned",
    base = d.baseline;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy);
  const normal = aligned && len ? {x: -dy / len, y: dx / len} : vertical ? {x: 1, y: 0} : {x: 0, y: 1};
  const project = (pt: DiagramPoint) =>
    aligned
      ? {x: pt.x + base * normal.x, y: pt.y + base * normal.y}
      : vertical
        ? {x: base, y: pt.y}
        : {x: pt.x, y: base};
  const start = project(a),
    end = project(b);
  const alongNormal = (x: number, y: number) => x * normal.x + y * normal.y;
  return {start, end, x: (start.x + end.x) / 2, y: (start.y + end.y) / 2, vertical, aligned, normal, alongNormal};
}
/** Keep the dimension close to its old centre when switching projections. */
export function reprojectDimension<T extends Partial<Dimension>>(
  a: DiagramPoint,
  b: DiagramPoint,
  d: T,
  axis: DimensionAxis,
  fs: number,
) {
  const old = dimensionEnds(a, b, {...d, baseline: dimensionBaseline(a, b, d, fs)});
  const {alongNormal} = dimensionEnds(a, b, {axis, baseline: 0});
  const baseline =
    axis === "aligned" ? alongNormal(old.x - (a.x + b.x) / 2, old.y - (a.y + b.y) / 2) : axis === "x" ? old.y : old.x;
  return {...d, axis, baseline};
}

/** A signed baseline is measured along the normal to the original segment. */
function alignedDimension(
  p: DiagramPainter,
  a: DiagramPoint,
  b: DiagramPoint,
  d: Dimension,
  size: number,
  source?: OffsetLabel,
) {
  const {start, end, x, y, normal} = dimensionEnds(a, b, d);
  const fs = d.fontSize ?? size,
    sw = d.strokeWidth ?? 1,
    head = d.headSize ?? size * 0.47;
  const len = Math.hypot(end.x - start.x, end.y - start.y);
  if (d.baseline) {
    const offset = d.baseline + Math.sign(d.baseline) * (d.extension ?? size * 0.25);
    for (const q of [a, b]) {
      p.path(
        "M" + [q.x, q.y] + "l" + [offset * normal.x, offset * normal.y],
        sw * 0.8,
        undefined,
        "black",
        undefined,
        d.dash,
      );
    }
  }
  const dx = d.dx ?? 0,
    dy = d.dy ?? 0;
  if (len > 1e-6) {
    const u = normal.y,
      v = -normal.x;
    // Leave actual space between the two shafts, so shaded paper remains visible.
    const halfWidth = d.label ? printLabelWidth(d.label, fs) * 0.5 + fs * 0.16 : 0;
    const halfHeight = fs * 0.63;
    const gap =
      d.gap ??
      (d.label && Math.abs(dx * normal.x + dy * normal.y) < fs * 0.25
        ? 2 * Math.min(halfWidth / Math.max(0.0001, Math.abs(u)), halfHeight / Math.max(0.0001, Math.abs(v)))
        : 0);
    const offset = d.gap ? 0 : dx * u + dy * v;
    if (gap > 0 && Math.abs(offset) < len / 2) {
      const radius = Math.min(gap / 2, Math.max(0, len / 2 - Math.abs(offset) - Math.min(head, len * 0.15)));
      for (const sign of [-1, 1]) {
        const t = offset + sign * radius;
        p.arrow({x: x + u * t, y: y + v * t}, sign < 0 ? start : end, sw, head, head * 0.65);
      }
    } else p.arrow(start, end, sw, head, head * 0.65, true);
  }
  if (d.label) p.label(source ?? d, source ? "text" : "label", () => diagramText(p, x + dx, y + dy, d.label!, fs));
}
export function dimension(
  p: DiagramPainter,
  a: DiagramPoint,
  b: DiagramPoint,
  d: Dimension,
  size: number,
  source?: OffsetLabel,
) {
  if (d.axis === "aligned") return alignedDimension(p, a, b, d, size, source);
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
