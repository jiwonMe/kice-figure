import type {SignalAxis, SignalAuxAxis, SignalPlotMark, SampleTrace} from "./signal-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";

type Axis = SignalAxis | SignalAuxAxis;
export function crossingValue(axis: SignalAxis, other: SignalAxis) {
  if (axis.crossAt === "min") return other.min ?? 0;
  if (axis.crossAt === "max") return other.max;
  return axis.crossAt ?? 0;
}

export function signalAxes(m: SignalPlotMark) {
  const {xAxis: X, yAxis: Y} = m;
  if (new Set(m.aux?.map((a) => a.id)).size !== (m.aux?.length ?? 0)) throw Error("Duplicate auxiliary axis ID");
  for (const a of [X, Y, ...(m.aux ?? [])])
    if (a.max <= (a.min ?? 0) || ("unit" in a && a.unit <= 0)) throw RangeError("Invalid signal axis domain or unit");
  const ux = X.unit * (X.reverse ? -1 : 1),
    uy = Y.unit * (Y.reverse ? 1 : -1);
  const left = (X.reverse ? X.max : (X.min ?? 0)) * ux,
    right = (X.reverse ? (X.min ?? 0) : X.max) * ux;
  const bottom = (Y.reverse ? Y.max : (Y.min ?? 0)) * uy,
    top = (Y.reverse ? (Y.min ?? 0) : Y.max) * uy;
  const xAt = crossingValue(Y, X),
    yAt = crossingValue(X, Y);
  function make(axis: Axis, horizontal: boolean, index?: number) {
    const aux = "id" in axis;
    const key = aux ? "aux:" + index : horizontal ? "xAxis" : "yAxis";
    const path = aux ? ["aux", index!] : [key];
    const min = axis.min ?? 0,
      far = (aux || m.frame) && axis.farSide;
    const sign = far ? -1 : 1;
    const side = horizontal ? (far ? top : bottom) : far ? right : left;
    const spine = aux
      ? side + (axis.offset ?? 0) * sign * (horizontal ? 1 : -1)
      : m.frame
        ? side
        : horizontal
          ? yAt * uy
          : xAt * ux;
    const a = horizontal ? left : bottom,
      b = horizontal ? right : top;
    const unit = aux ? ((b - a) * (axis.reverse ? -1 : 1)) / (axis.max - min) : horizontal ? ux : uy;
    const zero = aux ? (axis.reverse ? b : a) - min * unit : 0;
    const position = (value: number) => zero + value * unit;
    const inverse = (location: number) => (location - zero) / unit;
    const at = (value: number) => (horizontal ? {x: position(value), y: spine} : {x: spine, y: position(value)});
    const source = at(min),
      tip = at(axis.max);
    const ticks = (axis.ticks ?? []).map((tick) => {
      const point = at(tick.at);
      const mirror =
        m.frame && !aux && axis.mirrorTicks
          ? horizontal
            ? {x: point.x, y: far ? bottom : top}
            : {x: far ? left : right, y: point.y}
          : undefined;
      return {tick, point, mirror};
    });
    return {axis, key, path, aux, horizontal, sign, unit, zero, spine, position, inverse, at, source, tip, ticks};
  }
  const axes = [make(X, true), make(Y, false), ...(m.aux ?? []).map((a, i) => make(a, a.axis === "x", i))];
  function resolve(id: string | undefined, h: boolean) {
    if (id === undefined) return axes[h ? 0 : 1];
    const result = axes.find((q) => "id" in q.axis && q.axis.id === id && q.horizontal === h);
    if (!result) throw Error("Unknown " + (h ? "X" : "Y") + " scale " + id);
    return result;
  }
  function view(series?: Pick<SampleTrace, "xScale" | "yScale">) {
    const x = resolve(series?.xScale, true),
      y = resolve(series?.yScale, false);
    const project = (u: number, v: number) => ({x: x.position(u), y: y.position(v)});
    const map = (p: Point) => project(p.x, p.y);
    const vector = (p: Point) => ({x: p.x * x.unit, y: p.y * y.unit});
    const invert = (p: Point) => ({x: x.inverse(p.x), y: y.inverse(p.y)});
    const delta = (p: Point) => ({x: p.x / x.unit, y: p.y / y.unit});
    const x0 =
      x.aux || y.aux ? x.inverse(y.spine) : m.frame ? (!!X.reverse !== !!Y.farSide ? X.max : (X.min ?? 0)) : xAt;
    const y0 =
      x.aux || y.aux ? y.inverse(x.spine) : m.frame ? (!!Y.reverse !== !!X.farSide ? Y.max : (Y.min ?? 0)) : yAt;
    return {x, y, project, map, vector, invert, delta, x0, y0};
  }
  return {axes, view, ux, uy};
}
