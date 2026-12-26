import { t } from "../../i18n/index.js";
import type {CurveKnot} from "../../graphics/cubic.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {SignalPlotMark, SampleTrace, SignalAxis} from "../signal-types.js";
import {clamp, type PlotBox, type Ink} from "./ink.js";

export type TraceMethod = "curve" | "line" | "points";
export type Paper = {width: number; height: number};
export type PickedTrace = {id: string; method: TraceMethod; knots: CurveKnot[]; dashed?: boolean};
export type AxisMode = "arrows" | "frame" | "hidden";
export type Range = {min: number; max: number};
export type PlotScale = {x: Range; y: Range};
export const relativeScale: PlotScale = {x: {min: 0, max: 100}, y: {min: 0, max: 100}};
const num = (x: number) => +x.toPrecision(9);

export function calibrated(p: Point, box: PlotBox, scale: PlotScale): Point {
  return {
    x: num(scale.x.min + ((p.x - box.left) * (scale.x.max - scale.x.min)) / (box.right - box.left)),
    y: num(scale.y.min + ((box.bottom - p.y) * (scale.y.max - scale.y.min)) / (box.bottom - box.top)),
  };
}

/** Match the editor reference layer's object-fit: contain transform. Being
 * able to read a relative height does not imply the original has numeric ticks. */
export function tracedPlot(
  source: Paper,
  page: Paper,
  box: PlotBox,
  traces: PickedTrace[],
  mode: AxisMode,
  scale = relativeScale,
): SignalPlotMark {
  const w = box.right - box.left,
    h = box.bottom - box.top;
  const sx = scale.x.max - scale.x.min,
    sy = scale.y.max - scale.y.min;
  if (!(w >= 4 && h >= 4 && sx > 0 && sy > 0 && Number.isFinite(sx) && Number.isFinite(sy)))
    throw Error(t('축의 범위와 최솟값·최댓값을 확인해 주세요.'));
  const k = Math.min(page.width / source.width, page.height / source.height);
  const left = (page.width - k * source.width) / 2 + k * box.left,
    bottom = (page.height - k * source.height) / 2 + k * box.bottom;
  const ux = (w * k) / sx,
    uy = (h * k) / sy;
  const fs = num(Math.min(page.width / 12, page.height / 7, Math.max(5, Math.min(w, h) * k * 0.102)));
  const axis = (r: Range, unit: number): SignalAxis => ({
    ...(r.min ? {min: r.min} : {}),
    max: r.max,
    unit: num(unit),
    crossAt: "min",
    headSize: num(fs * 0.56),
    strokeWidth: num(fs * 0.045),
    ...(mode === "hidden" ? {hidden: true} : {}),
  });
  const toData = (d: Point) => ({x: num((d.x * sx) / w), y: num((-d.y * sy) / h)});
  const series = traces.map(
    ({id, method, knots, dashed}): SampleTrace => ({
      kind: "curve",
      id,
      ...(method === "points"
        ? {markersOnly: true, dot: num(fs * 0.155)}
        : dashed
          ? {dash: [num(fs * 0.34), num(fs * 0.18)]}
          : {}),
      knots: knots.map((p) => ({
        ...calibrated(p, box, scale),
        ...(p.in ? {in: toData(p.in)} : {}),
        ...(p.out ? {out: toData(p.out)} : {}),
        ...(p.smooth ? {smooth: true} : {}),
      })),
    }),
  );
  return {
    type: "signalPlot",
    name: "원본에서 옮긴 그래프",
    x: num(left - ux * scale.x.min),
    y: num(bottom + uy * scale.y.min),
    xAxis: axis(scale.x, ux),
    yAxis: axis(scale.y, uy),
    ...(mode === "frame" ? {frame: true} : {}),
    fontSize: fs,
    strokeWidth: num(fs * 0.105),
    series,
  };
}

export function changeBox(box: PlotBox, corner: string, p: Point, ink: Pick<Ink, "width" | "height">): PlotBox {
  const result = {...box};
  if (corner.includes("l")) result.left = clamp(p.x, 0, box.right - 5);
  if (corner.includes("t")) result.top = clamp(p.y, 0, box.bottom - 5);
  if (corner.includes("b")) result.bottom = clamp(p.y, box.top + 5, ink.height);
  if (corner.includes("r")) result.right = clamp(p.x, box.left + 5, ink.width);
  return result;
}
