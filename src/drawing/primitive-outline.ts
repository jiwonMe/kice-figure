import {t} from "../i18n/index.js";
import type {RecordNode} from "../workspace/figure-path.js";
import type {ContourDrawingMark, DrawingContour} from "./contour-types.js";
import type {CurveKnot as Knot} from "../graphics/cubic.js";
import {transformContour} from "./contour-edit.js";
import {contourShape} from "./contour-geometry.js";
import type {InkKind} from "./pattern-motifs.js";
const k = (4 * (Math.SQRT2 - 1)) / 3;
const pt = (x: number, y: number) => ({x, y});

function roundedRect(w: number, h: number, radius: number): Knot[] {
  const r = Math.min(w / 2, h / 2, Math.max(0, radius));
  if (!r) return [pt(0, 0), pt(w, 0), pt(w, h), pt(0, h)];
  const path: Knot[] = [];
  const corner = (x: number, y: number, u: number, v: number) => {
    const a = pt(x + u * r, y + v * r),
      b = pt(x - v * r, y + u * r);
    const prev = path.at(-1);
    if (!prev || a.x !== prev.x || a.y !== prev.y) path.push(a);
    path.at(-1)!.out = pt(-v * k * r, u * k * r);
    path.push({...b, in: pt(u * k * r, v * k * r)});
  };
  corner(w - r, r, 0, -1);
  corner(w - r, h - r, 1, 0);
  corner(r, h - r, 0, 1);
  corner(r, r, -1, 0);
  if (path[0].x === path.at(-1)!.x && path[0].y === path.at(-1)!.y) path[0].in = path.pop()!.in;
  if (path[0].x !== r || path[0].y !== 0) path.unshift(path.pop()!);
  return path;
}
function symbol(shape: string, r: number): Knot[] | undefined {
  const h = (r * Math.sqrt(3)) / 2,
    s = r / 2.5;
  switch (shape) {
    case "square":
      return [pt(-r, -r), pt(r, -r), pt(r, r), pt(-r, r)];
    case "circle":
      return [
        {x: r, y: 0, in: pt(0, -r * k), out: pt(0, r * k), smooth: true},
        {x: 0, y: r, in: pt(r * k, 0), out: pt(-r * k, 0), smooth: true},
        {x: -r, y: 0, in: pt(0, r * k), out: pt(0, -r * k), smooth: true},
        {x: 0, y: -r, in: pt(-r * k, 0), out: pt(r * k, 0), smooth: true},
      ];
    case "cross":
      return [
        pt(-r, -s),
        pt(-r, s),
        pt(-s, s),
        pt(-s, r),
        pt(s, r),
        pt(s, s),
        pt(r, s),
        pt(r, -s),
        pt(s, -s),
        pt(s, -r),
        pt(-s, -r),
        pt(-s, -s),
      ];
    case "diamond":
      return [pt(-r, 0), pt(0, -r), pt(r, 0), pt(0, r)];
    case "triangle-up":
      return [pt(0, -h), pt(-r, h), pt(r, h)];
    case "triangle":
      return [pt(0, (-4 * h) / 3), pt(-r, (2 * h) / 3), pt(r, (2 * h) / 3)];
    case "triangle-down":
      return [pt(0, h), pt(-r, -h), pt(r, -h)];
    case "triangle-left":
      return [pt(-h, 0), pt(h, -r), pt(h, r)];
    case "triangle-right":
      return [pt(h, 0), pt(-h, -r), pt(-h, r)];
  }
}

function paint(shape: DrawingContour, attrs: RecordNode) {
  const {
    fill,
    fillOpacity,
    strokeOpacity,
    strokeWidth,
    opacity,
    stroke,
    strokeDash,
    strokeDashOffset,
    strokeJoin,
    strokeCap,
  } = attrs;
  shape.strokeWidth = stroke && stroke !== "none" ? (strokeWidth ?? 1) : 0;
  if (shape.strokeWidth) {
    shape.stroke = stroke;
    shape.strokeCap = strokeCap ?? "butt";
    shape.strokeJoin = strokeJoin ?? "miter";
    if (strokeOpacity != null) shape.strokeOpacity = strokeOpacity;
    if (strokeDash?.length) {
      if (!strokeDash.every((v: number) => v > 0)) return false;
      shape.dash = strokeDash;
      if (strokeDashOffset) shape.dashOffset = strokeDashOffset;
    }
  }
  if (opacity !== undefined) shape.opacity = opacity;
  if (!shape.closed || !fill || fill === "none" || fill === "transparent" || fillOpacity === 0) return true;
  if (fillOpacity != null) shape.fillOpacity = fillOpacity;
  if (typeof fill === "string") {
    shape.fill = fill;
    return true;
  }
  const {stops, gradient} = fill;
  if (!stops?.length || stops[0].offset !== 0 || stops.at(-1)?.offset !== 1) return false;
  if (gradient === "radial") {
    if (
      (fill.r1 ?? 0) !== 0 ||
      (fill.r2 ?? 0.5) !== 0.5 ||
      [fill.x1, fill.x2, fill.y1, fill.y2].some((n) => n !== undefined && n !== 0.5)
    )
      return false;
    shape.radialStart = 0;
  } else if (gradient === "linear") {
    const {x1 = 0, y1 = 0, x2 = 1, y2 = 0} = fill;
    if (Math.abs(x1 + x2 - 1) + Math.abs(y1 + y2 - 1) + Math.abs(Math.hypot(x2 - x1, y2 - y1) - 1) > 1e-5) return false;
    shape.angle = (Math.atan2(y1 - y2, x2 - x1) * 180) / Math.PI;
  } else return false;
  shape.fill = stops[0].color;
  shape.endFill = stops.at(-1).color;
  if (stops.length > 2) shape.colorStops = stops.slice(1, -1);
  return true;
}

/** Convert only literal, self-contained Vega geometry. Conditional encodings and
 * gradients whose focal points cannot be represented stay in their native form. */
export function primitiveOutline(m: RecordNode): ContourDrawingMark | undefined {
  const {type, encode} = m;
  if (
    !["symbol", "rule", "rect"].includes(type) ||
    !encode?.update ||
    Object.keys(encode).length !== 1 ||
    Object.keys(m).some((k) => !["type", "encode", "locked", "name"].includes(k))
  )
    return;
  const attrs: RecordNode = {};
  for (const [key, ref] of Object.entries(encode.update as Record<string, RecordNode>)) {
    if (
      !ref ||
      !Object.hasOwn(ref, "value") ||
      Object.keys(ref).length !== 1 ||
      ![
        "x",
        "y",
        "width",
        "height",
        "x2",
        "y2",
        "cornerRadius",
        "size",
        "shape",
        "angle",
        "opacity",
        "strokeWidth",
        "stroke",
        "strokeDash",
        "strokeDashOffset",
        "strokeOpacity",
        "strokeCap",
        "strokeJoin",
        "fill",
        "fillOpacity",
      ].includes(key)
    )
      return;
    attrs[key] = ref.value;
  }
  const {x, y, width, height, x2, y2, cornerRadius, size, angle} = attrs;
  if (![x, y].every(Number.isFinite)) return;
  let knots: Knot[] | undefined;
  if (type === "rect" && width > 0 && height > 0 && x2 === undefined && y2 === undefined && !angle)
    knots = roundedRect(width, height, cornerRadius ?? 0);
  if (type === "symbol" && size > 0) knots = symbol(attrs.shape ?? "circle", Math.sqrt(size) / 2);
  if (type === "rule" && [x2, y2].every(Number.isFinite) && !angle) knots = [pt(0, 0), pt(x2 - x, y2 - y)];
  if (!knots) return;
  const shape: DrawingContour = {
    id: "S1",
    title: type === "rule" ? t("직선") : type === "rect" ? t("사각형") : t("기호"),
    knots,
    closed: type !== "rule",
  };
  if (!paint(shape, attrs)) return;
  return {
    type: "contourDrawing",
    x,
    y,
    ...(m.name && {name: m.name}),
    ...(m.locked && {locked: true}),
    shapes: [angle ? transformContour(shape, pt(0, 0), 1, 1, -angle) : shape],
  };
}
export function patternOutline(m: ContourDrawingMark, kind: InkKind) {
  const shape = m.shapes[0];
  const {width, height} = contourShape(shape);
  const spacing = Math.max(kind === "tile" ? 24 : 7, Math.hypot(width, height) / (kind === "tile" ? 64 : 350));
  return {...m, shapes: [{...shape, pattern: {kind, spacing}}]};
}
