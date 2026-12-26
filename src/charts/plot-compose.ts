import { t as tr } from "../i18n/index.js";
import {decorateKnots, type PointFormat} from "./plot-points.js";
import type {SampleTrace, SignalKnot, SignalPlotMark, SignalAxis} from "./signal-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {signalAxes} from "./signal-scales.js";
import {nextId} from "../science-edit.js";
import {axisTicks} from "./signal-edit.js";
import {shapeDraft} from "../drawing/shape-transform.js";

export type AxesTool = "plotAxes" | "plotPlane" | "plotFrame";
export type PlotMethod = "line" | "smooth" | "points";
export function axesTool(t: string): t is AxesTool {
  return t === "plotAxes" || t === "plotPlane" || t === "plotFrame";
}
export const chartDefaults = {
  maxX: 10,
  maxY: 10,
  divisions: 5,
  ticks: true,
  grid: false,
  axisTitles: true,
  showZero: true,
};
export type ChartOptions = typeof chartDefaults;
const fix = (v: number) => Number(v.toPrecision(9));

/** Print coordinates stay in the frame. All curve data lives in axis units. */
export function axesDraft(
  tool: AxesTool,
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  style = chartDefaults,
  shift = false,
  alt = false,
): SignalPlotMark {
  if (Math.hypot(dx, dy) < 3) {
    dx = 18 * fs;
    dy = 10 * fs;
    x -= dx / 2;
    y -= dy / 2;
    alt = false;
  }
  const [a, b, u, v] = shapeDraft("rect", x, y, dx, dy, shift, alt);
  const width = Math.max(fs * 3, Math.abs(u)),
    height = Math.max(fs * 3, Math.abs(v));
  const left = Math.min(a, a + u),
    top = Math.min(b, b + v);
  const centered = tool === "plotPlane",
    frame = tool === "plotFrame";
  const ticks = Math.max(1, Math.min(24, Math.round(style.divisions)));
  const count = centered ? Math.max(2, 2 * Math.floor(ticks / 2)) : ticks;
  function axis(h: boolean, size: number, max: number): SignalAxis {
    const min = centered ? -max : 0;
    const unit = size / (max - min);
    const values = axisTicks({max, min}, count);
    // Keep all requested marks and grid lines, only skip captions that would overlap.
    const captions = values.map(({at}) => String(+at.toPrecision(4)));
    const required = fs * (h ? Math.max(1.5, 0.58 * Math.max(...captions.map((t) => t.length)) + 0.52) : 1.25);
    const stride = Math.max(1, Math.ceil((required * count) / size));
    const labelled = new Set(values.filter((_, i) => (i - (centered ? count / 2 : 0)) % stride === 0));
    return {
      min,
      max,
      unit: fix(unit),
      strokeWidth: sw,
      headSize: fix(fs * 0.56),
      tickLength: fix(fs * 0.33),
      title: style.axisTitles
        ? {
            text: h ? "*x*" : "*y*",
            dx: fix(fs * (h ? (frame ? 0 : 1.06) : frame ? -1.5 : 0)),
            dy: fix(fs * (h ? (frame ? 1.8 : 0) : -1.02)),
          }
        : undefined,
      ticks: style.ticks
        ? values
            .filter(({at}) => at !== 0 && (frame || at < max))
            .map((k) => ({
              ...k,
              side: frame ? ("positive" as const) : ("both" as const),
              label: labelled.has(k)
                ? {
                    text: captions[values.indexOf(k)],
                    dx: h ? 0 : fix(-fs * (0.53 + 0.21 * k.label.text.length)),
                    dy: h ? fix(fs * 0.88) : 0,
                    fontSize: fix(fs * 0.88),
                  }
                : undefined,
            }))
        : [],
    };
  }
  const xAxis = axis(true, width, style.maxX),
    yAxis = axis(false, height, style.maxY);
  const result: SignalPlotMark = {
    type: "signalPlot",
    x: fix(left + (centered ? width / 2 : 0)),
    y: fix(top + height * (centered ? 0.5 : 1)),
    frame,
    xAxis,
    yAxis,
    origin: style.showZero ? {text: centered ? "O" : "0", dx: fix(-fs * 0.7), dy: fix(fs * 0.83)} : undefined,
    fontSize: fs,
    strokeWidth: fix(sw * 1.45),
    series: [],
  };
  if (style.grid)
    result.grid = {
      left: xAxis.min!,
      right: xAxis.max,
      bottom: yAxis.min!,
      top: yAxis.max,
      columns: axisTicks(xAxis, count)
        .slice(1, -1)
        .filter((t) => t.at !== 0)
        .map((t) => t.at),
      rows: axisTicks(yAxis, count)
        .slice(1, -1)
        .filter((t) => t.at !== 0)
        .map((t) => t.at),
      strokeWidth: fix(sw * 0.47),
      dash: [3, 3],
    };
  return result;
}

/** Use shared tangents at interior anchors. Monotone intervals flatten at
 * extrema, so a smooth fit never invents a taller peak than its samples. */
export function plotKnots(points: Point[], kind: PlotMethod): SignalKnot[] {
  const knots: SignalKnot[] = points.map(({x, y}) => ({x: fix(x), y: fix(y)}));
  if (kind !== "smooth" || knots.length < 2) return knots;
  const spans = points.slice(1).map((p, i) => ({x: p.x - points[i].x, y: p.y - points[i].y}));
  const direction = Math.sign(spans[0].x);
  if (direction && spans.every((v) => direction * v.x > 0)) {
    const slopes = spans.map((p) => p.y / p.x);
    knots.forEach((k, i) => {
      const a = slopes[i - 1] ?? slopes[i],
        b = slopes[i] ?? a;
      const m = a * b <= 0 ? 0 : (2 * a * b) / (a + b);
      const vector = (delta: number) => ({x: fix(delta / 3), y: fix((m * delta) / 3)});
      if (i) k.in = vector(-spans[i - 1].x);
      if (i + 1 < knots.length) k.out = vector(spans[i].x);
      if (k.in && k.out) k.smooth = true;
    });
  } else {
    knots.forEach((k, i) => {
      const prev = points[i - 1] ?? k,
        next = points[i + 1] ?? k;
      const v = {x: fix((next.x - prev.x) / 6), y: fix((next.y - prev.y) / 6)};
      if (i) k.in = {x: -v.x, y: -v.y};
      if (i + 1 < knots.length) k.out = v;
      if (k.in && k.out) k.smooth = true;
    });
  }
  return knots;
}

export type InkStyle = PointFormat & {dot: boolean; dashed: boolean; stroke: string; width: number; radius: number};
export function addPlotSeries(m: SignalPlotMark, points: Point[], kind: PlotMethod, style: InkStyle) {
  if (points.length < (kind === "points" ? 1 : 2)) throw Error(tr('점을 더 찍어 주세요.'));
  const id = nextId(m.series, "S");
  const s: SampleTrace = {
    id,
    kind: "curve",
    knots: decorateKnots(m, plotKnots(points, kind), style),
    stroke: style.stroke,
    strokeWidth: style.width,
  };
  if (kind === "points") s.markersOnly = true;
  if (style.dot || kind === "points") s.dot = style.radius;
  if (style.dashed && kind !== "points") s.dash = [6, 4];
  return {part: "series:" + id, mark: {...m, series: [...m.series, s]}};
}

/** Snap in screen space, accounting for reversed and non-uniform axes. */
export function plotSnap(m: SignalPlotMark, p: Point, z: number, free: boolean, lock: boolean, prev?: Point) {
  const {view} = signalAxes(m);
  const {invert, map, x, y} = view();
  const val = invert(p);
  if (!free)
    for (const key of ["x", "y"] as const) {
      const q = key === "x" ? x : y,
        a = q.axis;
      const lo = a.min ?? 0;
      const values = [lo, a.max, 0, ...q.ticks.map((k) => k.tick.at)];
      const step = (a.max - lo) / (lo === -a.max ? 20 : 10);
      values.push(lo + Math.round((val[key] - lo) / step) * step);
      if (prev) values.push(prev[key]);
      let best = 5;
      for (const t of values) {
        const d = Math.abs(q.position(t) - p[key]) * z;
        if (d < best) {
          val[key] = t;
          best = d;
        }
      }
    }
  if (lock && prev) {
    const u = map(prev);
    if (Math.abs(p.x - u.x) > Math.abs(p.y - u.y)) val.y = prev.y;
    else val.x = prev.x;
  }
  return {x: fix(val.x), y: fix(val.y)};
}
export function readCoordinates(text: string): Point[] {
  const rows = text.trim().replaceAll("−", "-").split(/\r?\n/);
  const points: Point[] = [];
  for (const [i, row] of rows.entries()) {
    const line = row.trim();
    if (!line) continue;
    const data = line.split(/[,\s;]+/);
    if (i === 0 && data.length === 2 && data.every((s) => s !== "" && !Number.isFinite(Number(s)))) continue;
    if (data.length !== 2 || data.some((s) => !s || !Number.isFinite(Number(s))))
      throw Error(tr('{0}행의 X, Y 두 수를 확인하세요.', i + 1));
    points.push({x: Number(data[0]), y: Number(data[1])});
  }
  if (!points.length) throw Error(tr('X와 Y를 두 열로 입력하세요.'));
  return points;
}
