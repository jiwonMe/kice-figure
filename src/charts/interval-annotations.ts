import type {Axis, Config, EncodeEntry, Mark, NumericValueRef, ScaleType} from "vega";
import type {FigureAnchor, FigureMark, FigureRectMark, FigureScope, FigureTextMark, IntervalEndpoint, IntervalMark} from "../types.js";
import {splitAccessPath} from "vega";
import {bandPosition, positioned} from "../workspace/positions.js";

// Average two *screen* positions, also for nonlinear scales and reversed ranges.
function midpoint(start: NumericValueRef, end: NumericValueRef): NumericValueRef {
  if ("value" in start && typeof start.value === "number" && !("scale" in start) &&
      "value" in end && typeof end.value === "number" && !("scale" in end)) {
    return {value: (start.value + end.value) / 2};
  }
  return {...start, mult: 0.5, offset: {...end, mult: 0.5}};
}

function endpointExpression(scale: string, ref: IntervalEndpoint) {
  const value = typeof ref.field === "string"
    ? "datum" + splitAccessPath(ref.field).map(k => "[" + JSON.stringify(k) + "]").join("")
    : JSON.stringify(ref.value);
  return "scale(" + JSON.stringify(scale) + ", " + value + ")";
}

function intervalPoint(source: IntervalMark, anchor: FigureAnchor, path: string) {
  const {band, extent} = source;
  if (!Array.isArray(band) || !band.length || !extent?.from || !extent?.to) {
    throw new TypeError(path + ".mark references an incomplete interval");
  }
  const at = anchor.at ?? "end";
  const level = anchor.bandLevel ?? band.length - 1;
  if (!Number.isInteger(level) || level < 0 || level >= band.length) {
    throw new TypeError(path + ".bandLevel must index a band of the referenced interval");
  }
  const category = bandPosition(band.slice(0, level + 1), 0.5);
  const first = {scale: extent.scale, ...extent.from};
  const last = {scale: extent.scale, ...extent.to};
  let value: NumericValueRef = at === "center" ? midpoint(first, last) : at === "start" ? first : last;
  if (anchor.gap != null) {
    if (!Number.isFinite(anchor.gap) || anchor.gap < 0) {
      throw new TypeError(path + ".gap requires a nonnegative distance and a start or end anchor");
    }
    const start = endpointExpression(extent.scale, extent.from);
    const end = endpointExpression(extent.scale, extent.to);
    const gap = at === "start" ? -anchor.gap : anchor.gap;
    value = positioned(value, {signal: `(${end} < ${start} ? -1 : ${end} > ${start} ? 1 : 0) * ${gap}`});
  }
  return source.orient === "vertical" ? {x: category, y: value} : {x: value, y: category};
}

function rectanglePoint(source: FigureRectMark, anchor: FigureAnchor, path: string) {
  if (anchor.at !== "center" || anchor.bandLevel != null || anchor.gap != null || source.anchor) {
    throw new TypeError(path + ".mark requires an unanchored rect and a center anchor");
  }
  const positions = source.encode?.update ?? {};
  function coordinate(name: "x" | "x2" | "y" | "y2"): NumericValueRef {
    const ref = positions[name];
    if (!ref || Array.isArray(ref) || !["value", "field", "signal"].some(k => k in ref) ||
        Object.keys(ref).some(k => !["value", "field", "signal", "scale"].includes(k))) {
      throw new TypeError(path + ".mark requires simple x, x2, y and y2 update channels on the reference rect");
    }
    return ref;
  }
  return {x: midpoint(coordinate("x"), coordinate("x2")), y: midpoint(coordinate("y"), coordinate("y2"))};
}

type AnnotationMark = FigureTextMark | FigureRectMark;

function textAnnotation(mark: AnnotationMark, source: FigureTextMark, path: string): Mark {
  const {anchor, ...result} = mark;
  if (!anchor) throw new TypeError(path + ".anchor is required");
  const at = anchor.at ?? "end";
  if (mark.from || anchor.bandLevel !== undefined || anchor.alignX !== undefined || anchor.alignY !== undefined) {
    throw new TypeError(path + ".anchor on text uses the source label's scene items");
  }
  const update: EncodeEntry = {...mark.encode?.update};
  if (at === "bounds") {
    if (mark.type !== "rect" || (["gap", "dx", "dy"] as const).some(k => anchor[k] !== undefined) ||
        ["x", "x2", "xc", "width", "y", "y2", "yc", "height"].some(k => k in update)) {
      throw new TypeError(path + ".anchor bounds supplies the rectangle's complete geometry");
    }
    if (!mark.style && !Object.values(mark.encode ?? {}).some(channels => channels.fill !== undefined)) {
      update.fill = {signal: "background || 'white'"};
    }
    const padding = anchor.padding ?? 0;
    for (const [channel, bound, side, direction] of [
      ["x", "x1", "left", -1], ["x2", "x2", "right", 1],
      ["y", "y1", "top", -1], ["y2", "y2", "bottom", 1]
    ] as const) {
      const inset = typeof padding === "number" ? padding : padding[side] ?? 0;
      update[channel] = positioned({field: "bounds." + bound}, direction * inset);
    }
  } else {
    if (mark.type !== "text" || !["start", "end"].includes(at) || anchor.padding !== undefined) {
      throw new TypeError(path + ".anchor on text requires start/end for a label or bounds for a rectangle");
    }
    const before = at === "start";
    const gap = anchor.gap ?? 0;
    if (!Number.isFinite(gap) || gap < 0) throw new TypeError(path + ".anchor.gap must be nonnegative");
    update.x ??= positioned(positioned({field: before ? "bounds.x1" : "bounds.x2"}, before ? -gap : gap), anchor.dx);
    // Vega's horizontal text bounds start at the alphabetic baseline minus
    // round(0.8 * fontSize); this includes the source mark's baseline and dy.
    update.y ??= positioned({signal: "datum.bounds.y1 + round(0.8 * (datum.fontSize || 11))"}, anchor.dy);
    update.align ??= {value: before ? "right" : "left"};
  }
  return {...result, from: {data: source.name}, encode: {...mark.encode, update}};
}

export function compileIntervalAnnotation(mark: AnnotationMark, targets: Map<string, FigureMark>, path: string,
  previous: Map<string, FigureMark>, paintBefore: Map<Mark, string>): Mark {
  const {anchor, ...result} = mark;
  if (!anchor) throw new TypeError(path + ".anchor is required");
  const source = targets.get(anchor.mark) ?? previous.get(anchor.mark);
  if (source?.type === "text") {
    if (!previous.has(anchor.mark)) throw new TypeError(path + ".anchor.mark must follow its source text");
    const annotation = textAnnotation(mark, source, path);
    if (mark.zindex === undefined && (anchor.at === "bounds" || anchor.at === "start")) {
      paintBefore.set(annotation, anchor.mark);
    }
    return annotation;
  }
  if (!source || (source.type !== "interval" && source.type !== "rect")) {
    throw new TypeError(path + ".anchor.mark must name an interval, rect or earlier text in the same group");
  }
  if (!["text", "rect"].includes(mark.type)) throw new TypeError(path + ".anchor requires a text or rect mark");
  if (anchor.at !== undefined && !["start", "center", "end"].includes(anchor.at)) {
    throw new TypeError(path + ".anchor.at requires start, center or end");
  }
  if (anchor.padding !== undefined) throw new TypeError(path + ".anchor.padding requires a bounds anchor on text");
  const point = source.type === "rect"
    ? rectanglePoint(source, anchor, path + ".anchor")
    : intervalPoint(source, anchor, path + ".anchor");
  const update: EncodeEntry = {...mark.encode?.update};
  for (const axis of ["x", "y"] as const) {
    const align = anchor[axis === "x" ? "alignX" : "alignY"];
    if (align !== undefined && (mark.type !== "rect" || !["start", "center", "end"].includes(align))) {
      throw new TypeError(path + ".anchor alignment requires a rectangle and start, center or end");
    }
    // An explicit coordinate lets category labels and margin annotations pin one
    // axis to the page while continuing to follow the bar on the other axis.
    if ([axis, axis + "c", axis + "2"].some(channel => update[channel] !== undefined)) continue;
    const suffix = mark.type === "text" || align === "start" ? "" : align === "end" ? "2" : "c";
    update[axis + suffix] = positioned(point[axis], anchor[axis === "x" ? "dx" : "dy"]);
  }
  if (mark.from === undefined && source.from !== undefined) result.from = source.from;
  return {...result, encode: {...mark.encode, update}};
}

function axisLayer(axis: Pick<Axis, "scale" | "zindex" | "orient">, config: Config, scales: Map<string, ScaleType>) {
  const band = scales.get(axis.scale) === "band" ? config.axisBand : undefined;
  if (axis.zindex != null || band?.zindex != null) return axis.zindex ?? band?.zindex;
  const orient = axis.orient;
  if (typeof orient !== "string") {
    // An orientation-dependent encode cannot set a static Vega mark zindex.
    const choices = ["axisX", "axisY", "axisTop", "axisRight", "axisBottom", "axisLeft"] as const;
    return choices.some(key => config[key]?.zindex != null) ? 0 : config.axis?.zindex;
  }
  const directions = {left: config.axisLeft, right: config.axisRight, top: config.axisTop, bottom: config.axisBottom};
  const direction = directions[orient];
  const xy = orient === "bottom" || orient === "top" ? config.axisX : config.axisY;
  return direction?.zindex ?? xy?.zindex ?? config.axis?.zindex;
}

// A mark must follow its data source in Vega declaration order. Its background
// and any left-hand prefix, however, should paint before the source text.
interface PaintLayer {zindex?: number}

export function orderAnnotationBackgrounds(marks: Mark[], paintBefore: Map<PaintLayer, string>,
  scope: FigureScope, config: Config = {}, scales: Map<string, ScaleType>) {
  if (!paintBefore.size) return marks;
  const byName = new Map(marks.filter(mark => mark.name).map(mark => [mark.name, mark]));
  const earlier = new Map<PaintLayer, PaintLayer[]>();
  for (const [mark, target] of paintBefore) {
    const parent = byName.get(target)!;
    if (!earlier.has(parent)) earlier.set(parent, []);
    earlier.get(parent)!.push(mark);
  }
  const paint: PaintLayer[] = [];
  function place(mark: PaintLayer) {
    for (const child of earlier.get(mark) ?? []) place(child);
    paint.push(mark);
  }
  // Axes are declared before authored marks, legends and titles after them.
  // Keep their native positions even when Vega configuration sets their layer.
  const original = new Map<PaintLayer, number>();
  for (const axis of scope.axes ?? []) original.set(axis, axisLayer(axis, config, scales) ?? 0);
  for (const mark of marks) original.set(mark, mark.zindex ?? 0);
  for (const legend of scope.legends ?? []) original.set(legend, legend.zindex ?? config.legend?.zindex ?? 0);
  if (scope.title) {
    if (typeof scope.title === "string") scope.title = {text: scope.title};
    original.set(scope.title, scope.title.zindex ?? config.title?.zindex ?? 0);
  }
  // Vega visits zero-indexed marks in declaration order first, then visits
  // nonzero layers in numeric order. Stable sorting preserves ties.
  const sorted = [...original].sort(([, a], [, b]) => Number(!!a) - Number(!!b) || a - b);
  for (const [mark] of sorted) if (!paintBefore.has(mark)) place(mark);
  for (const [index, mark] of paint.entries()) mark.zindex = index + 1;
  return marks;
}
