import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {cubicSegment} from "../graphics/cubic.js";
import type {signalAxes} from "./signal-scales.js";
import type {SignalTick, SignalPlotMark, SignalTrace} from "./signal-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import {plotValue} from "./signal-values.js";
import {withTextOrigin} from "../print/text-source.js";

type Segment = ReturnType<typeof cubicSegment>;
type Axes = ReturnType<typeof signalAxes>;
type Trace = {series: SignalTrace; segments: (Segment | undefined)[]; transform: ReturnType<Axes["view"]>};
const eps = 1e-7;

/** All real intersections with a horizontal or vertical line. Split at
 * derivative roots so that even tangencies and backwards arcs are retained.
 * When the complete segment is on the line, return just its endpoints. */
export function lineIntersections({a, b, c, d, at}: Segment, key: "x" | "y", level: number): Point[] {
  const p = a[key] - level,
    q = c[key] - level,
    r = d[key] - level,
    s = b[key] - level;
  if (Math.max(p, q, r, s) < -eps || Math.min(p, q, r, s) > eps) return [];
  const A = s - p + 3 * (q - r),
    B = 3 * (r + p - 2 * q),
    C = 3 * (q - p);
  if (Math.abs(A) + Math.abs(B) < eps) {
    if (Math.abs(C) < eps) return Math.abs(p) < eps ? [a, b] : [];
    const t = -p / C;
    return t >= -eps && t <= 1 + eps ? [at(Math.min(1, Math.max(0, t)))] : [];
  }
  const f = (t: number) => ((A * t + B) * t + C) * t + p;
  const cuts = [0, 1];
  const add = (t: number) => {
    if (t > eps && t < 1 - eps) cuts.push(t);
  };
  if (Math.abs(A) < eps) add(-C / (2 * B));
  else {
    const delta = B * B - 3 * A * C;
    if (delta >= 0) {
      const z = Math.sqrt(delta);
      add((-B - z) / (3 * A));
      if (z > eps) add((-B + z) / (3 * A));
    }
  }
  cuts.sort((a, b) => a - b);
  const hits: Point[] = [];
  for (const [i, t] of cuts.entries()) {
    const v = f(t);
    if (Math.abs(v) < eps) hits.push(at(t));
    if (!i) continue;
    let left = cuts[i - 1],
      right = t;
    const start = f(left);
    if (Math.abs(start) < eps || Math.abs(v) < eps || start * v >= 0) continue;
    for (let k = 0; k < 34; k++) {
      const mid = (left + right) / 2;
      if (f(mid) * start > 0) left = mid;
      else right = mid;
    }
    hits.push(at((left + right) / 2));
  }
  return hits;
}

type Encounter = {
  series: SignalTrace;
  point: Point;
  value: Point;
  other: Point;
  distance: number;
  label?: OffsetLabel;
  marker?: OffsetLabel;
  dx: number;
  dy: number;
};
export type Reading = {hits: Encounter[]; from: Point; to: Point; origin: Point};
export function plotReadings(axes: Axes["axes"], traces: Trace[], fs: number) {
  const result = new Map<SignalTick, Reading>();
  for (const {horizontal, axis, ticks} of axes) {
    if (axis.hidden) continue;
    const key = horizontal ? "x" : "y",
      side = horizontal ? "y" : "x";
    for (const {tick, point: origin} of ticks) {
      const style = tick.reading;
      if (!style) continue;
      let hits: Encounter[] = [];
      for (const {series, segments, transform} of traces) {
        if (series.kind === "curve" && series.markersOnly) continue;
        if (style.series !== undefined && series.id !== style.series) continue;
        let last: Point | undefined;
        for (const line of segments) {
          if (!line) {
            last = undefined;
            continue;
          }
          for (const point of lineIntersections(line, key, origin[key])) {
            if (last && Math.abs(last[side] - point[side]) < eps) continue;
            last = point;
            const distance = point[side] - origin[side];
            const other = horizontal ? {x: transform.y.spine, y: point.y} : {x: point.x, y: transform.x.spine};
            hits.push({
              series,
              point,
              value: transform.invert(point),
              other,
              distance,
              dx: horizontal ? -fs * 0.83 * transform.y.sign : 0,
              dy: horizontal ? 0 : fs * 0.77 * transform.x.sign,
            });
          }
        }
      }
      hits.sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance));
      if (style.nearest) hits = hits.slice(0, 1);
      let from = origin,
        to = origin;
      for (const [i, hit] of hits.entries()) {
        const marker = style.markers?.[i];
        if (marker) hit.marker = withTextOrigin(marker, {...marker, text: plotValue(marker.text, hit.value)});
        const label = style.project && style.labels?.[i];
        if (label) hit.label = withTextOrigin(label, {...label, text: plotValue(label.text, hit.value)});
        if (hit.point[side] < from[side]) from = hit.point;
        if (hit.point[side] > to[side]) to = hit.point;
      }
      result.set(tick, {from, to, origin, hits});
    }
  }
  return result;
}

export function readingLabel(t: SignalTick) {
  const label = t.label;
  return label?.text.includes("{value}")
    ? withTextOrigin(label, {...label, text: label.text.replaceAll("{value}", String(+t.at.toPrecision(6)))})
    : label;
}

export function addReading(m: SignalPlotMark, axis: "xAxis" | "yAxis") {
  const a = m[axis],
    ticks = a.ticks ?? [],
    fs = m.fontSize ?? 26;
  const span = a.max - (a.min ?? 0);
  let at = (a.min ?? 0) + span / 2;
  for (let j = 0; j < 12 && ticks.some((t) => t.reading && Math.abs(t.at - at) < span * 0.02); j++)
    at = (a.min ?? 0) + (j % 2 ? 0.5 - (j + 1) * 0.033 : 0.5 + (j + 2) * 0.033) * span;
  const nearest = ticks.findIndex((t) => !t.reading && Math.abs(t.at - at) < span * 0.025);
  const reading = {dot: fs * 0.145, dash: [fs * 0.18, fs * 0.115], strokeWidth: fs * 0.04};
  const next = ticks.slice();
  const index = nearest >= 0 ? nearest : ticks.length;
  next[index] =
    nearest >= 0 ? {...next[index], reading} : {at: +at.toPrecision(6), length: 0, label: {text: "{value}"}, reading};
  return {next: {...m, [axis]: {...a, ticks: next}}, key: "ticks:" + axis + ":" + index};
}
