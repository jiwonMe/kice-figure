import type {FigureMark} from "../../types.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {labelBox} from "../../graphics/diagram-label.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {signalLayout} from "../../charts/signal-geometry.js";
import {pinProjector} from "../pin-coordinates.js";
import {scaledPin} from "../pin-scale.js";

type Anchor = Point & {radius: number};
type Box = Point & {width: number; height: number};

/** Remove intervals that would overprint a tick caption or an axis title. */
function openIntervals(a: Anchor, b: Anchor, boxes: Box[], gap: number) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length <= a.radius + b.radius + 2 * gap) return [];
  const d = {x: (b.x - a.x) / length, y: (b.y - a.y) / length};
  const at = (v: number) => ({x: a.x + v * d.x, y: a.y + v * d.y});
  const end = length - b.radius - gap;
  let start = a.radius + gap;
  const cuts = boxes
    .flatMap((box) => {
      let lo = start,
        hi = end;
      for (const k of ["x", "y"] as const) {
        const delta = box[k] - a[k],
          size = (k === "x" ? box.width : box.height) / 2 + gap;
        if (Math.abs(d[k]) < 1e-9) {
          if (Math.abs(delta) > size) return [];
          continue;
        }
        const mid = delta / d[k],
          r = size / Math.abs(d[k]);
        lo = Math.max(lo, mid - r);
        hi = Math.min(hi, mid + r);
      }
      return hi > lo ? [{lo, hi}] : [];
    })
    .sort((u, v) => u.lo - v.lo);
  const spans = [];
  for (const {lo, hi} of cuts) {
    if (lo > start + gap) spans.push([at(start), at(lo)]);
    start = Math.max(start, hi);
  }
  if (end > start + gap) spans.push([at(start), at(end)]);
  return spans;
}

export function transectLines(marks: FigureMark[]) {
  const pins = new Map<string, Anchor | undefined>();
  for (const map of marks) {
    if ((map.type !== "koreaMap" && map.type !== "worldMap") || !map.pins?.some((p) => p.anchorId)) continue;
    const project = pinProjector(map);
    for (const pin of map.pins) {
      const id = pin.anchorId;
      if (!id) continue;
      // Ungrouping a copy can produce two identically named endpoints.
      // Never guess which one should receive the measurement.
      const [x, y] = project([pin.lon, pin.lat]);
      const point = scaledPin(map, pin);
      const visible = x >= 0 && x <= map.width && y >= 0 && y <= map.height;
      pins.set(
        id,
        !pins.has(id) && visible
          ? {x: map.x + x, y: map.y + y, radius: point.symbol === "none" ? 0 : (point.radius ?? 5)}
          : undefined,
      );
    }
  }
  const paint = new DiagramPainter(1);
  for (const m of marks) {
    if (m.type !== "signalPlot" || !m.transect || m.transect.hidden) continue;
    const v = m.transect;
    const {traces, axes, fs} = signalLayout(m);
    const trace = traces.find((q) => q.series.kind === "curve" && (!v.series || q.series.id === v.series));
    if (!trace || trace.points.length < 2 || trace.series.kind !== "curve") continue;
    const obstacles: Box[] = [];
    const global = (p: Point) => ({x: m.x + p.x, y: m.y + p.y});
    for (const {axis: a, tip, horizontal: h, ticks, sign} of axes) {
      if (a.hidden) continue;
      if (a.title)
        obstacles.push(
          labelBox(a.title, global(tip), fs, h ? -fs * 0.62 : -sign * fs * 0.87, h ? sign * fs * 0.82 : fs * 0.43),
        );
      for (const {tick: t, point} of ticks)
        if (t.label)
          obstacles.push(labelBox(t.label, global(point), fs, h ? 0 : -sign * fs * 0.77, h ? sign * fs * 0.71 : 0));
    }
    for (const {knot, point} of trace.points)
      if (knot.label) obstacles.push(labelBox(knot.label, global(point), fs, 0, -fs * 0.74));
    for (const [id, j] of [
      [v.from, 0],
      [v.to, trace.points.length - 1],
    ] as const) {
      const pin = pins.get(id);
      if (!pin) continue;
      const {knot, point} = trace.points[j];
      const from = {...global(point), radius: knot.dot ?? trace.series.dot ?? 0};
      const width = v.strokeWidth ?? fs * 0.045;
      for (const [a, b] of openIntervals(from, pin, obstacles, width))
        paint.line(
          a.x,
          a.y,
          b.x,
          b.y,
          width,
          v.stroke ?? "black",
          v.solid ? undefined : (v.dash ?? [fs * 0.23, fs * 0.13]),
        );
    }
  }
  return paint.marks.map((mark) => ({...mark, interactive: false}));
}
