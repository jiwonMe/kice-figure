import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {SampleTrace, SignalAxis, SignalKnot, SignalPlotMark, SignalTick} from "../signal-types.js";
import {niceStep} from "../numeric-axis.js";
import {describeProfile, sampleElevation} from "./data.js";

export type ElevationInk = "land" | "ocean" | "outline";
export function tintProfile(s: SampleTrace, mode: ElevationInk, floor: number) {
  const next = {...s};
  delete next.fillSide;
  if (mode === "outline") {
    delete next.fill;
    delete next.baseline;
  } else {
    next.fill = mode === "ocean" ? "#b3b3b3" : "#e5e5e5";
    next.baseline = mode === "ocean" ? 0 : floor;
    if (mode === "ocean") next.fillSide = "below";
  }
  return next;
}

const precision = (v: number) => +v.toPrecision(10);
export const elevationValue = (v: number) => v.toLocaleString("en-US", {maximumFractionDigits: 6}).replace("-", "−");

function ticks(min: number, max: number, step: number, fs: number, horizontal: boolean): SignalTick[] {
  const values: SignalTick[] = [];
  const dx = horizontal ? 0 : -fs * (0.33 + Math.max(elevationValue(min).length, elevationValue(max).length) * 0.24);
  const tick = (at: number, caption: boolean) => {
    const t: SignalTick = {at, side: "positive"};
    if (caption) t.label = {text: elevationValue(at), dx, dy: horizontal ? 0.8 * fs : 0};
    else t.length = 0.19 * fs;
    values.push(t);
  };
  for (let j = 0; j <= 60; j++) {
    const at = precision(min + (step * j) / 2);
    if (at > max) break;
    if (horizontal && max - at > 0 && max - at < step * (j % 2 === 0 ? 0.72 : 0.13)) continue;
    tick(at, j % 2 === 0 || (horizontal && at === max));
  }
  if (horizontal && values.at(-1)?.at !== max) tick(max, true);
  return values;
}

/** Fit the data rectangle without changing its size, left edge or top edge on the page. */
export function fitElevation(m: SignalPlotMark, seriesIndex = 0) {
  const s = m.series[seriesIndex];
  if (s?.kind !== "curve" || s.xScale || s.yScale || s.knots.length < 2) return m;
  const fs = m.fontSize ?? 26,
    oldX = m.xAxis,
    oldY = m.yAxis;
  const width = oldX.unit * (oldX.max - (oldX.min ?? 0)),
    height = oldY.unit * (oldY.max - (oldY.min ?? 0));
  const {minimum, maximum} = describeProfile(s.knots);
  const furthest = s.knots.reduce((v, k) => Math.max(v, k.x), 0);
  if (furthest <= 0) return m;
  const step = niceStep((Math.max(1, maximum) - Math.min(0, minimum)) * Math.max(0.76, (fs * 7.3) / height));
  const max = precision(step * Math.max(1, Math.ceil(maximum / step)));
  const min = precision(step * Math.min(0, Math.floor(minimum / step)));
  const kmStep = niceStep(furthest * Math.max(0.55, (fs * 5 * (1.3 + elevationValue(furthest).length * 0.48)) / width));
  const xAxis: SignalAxis = {
    ...oldX,
    min: 0,
    max: furthest,
    unit: width / furthest,
    crossAt: "min",
    ticks: ticks(0, furthest, kmStep, fs, true),
  };
  const yAxis: SignalAxis = {...oldY, min, max, unit: height / (max - min), ticks: ticks(min, max, step, fs, false)};
  const trace = s.fill && !s.fillSide ? {...s, baseline: min} : s;
  return {
    ...m,
    x: m.x + (oldX.min ?? 0) * oldX.unit,
    y: m.y - oldY.max * oldY.unit + max * yAxis.unit,
    xAxis,
    yAxis,
    series: m.series.map((q, i) => (i === seriesIndex ? trace : q)),
  };
}

export function profileKnots(points: DiagramPoint[], fs: number, filledStart = false): SignalKnot[] {
  return points.map(({x, y}, i) =>
    i === 0 || i === points.length - 1
      ? {x, y, dot: fs * 0.182, dotFill: filledStart && i === 0 ? "black" : "white"}
      : {x, y},
  );
}

export function makeElevationProfile(
  cx: number,
  cy: number,
  k = 1,
  points = sampleElevation(),
  mode: ElevationInk = "land",
  filledStart = false,
): SignalPlotMark {
  const fs = 17.5 * k,
    width = 385 * k,
    height = 191 * k;
  const axis = {max: 1, tickLength: fs * 0.32, arrow: false, strokeWidth: k, tickWidth: k * 0.9};
  const series: SampleTrace = {
    id: "단면",
    kind: "curve",
    knots: profileKnots(points, fs, filledStart),
    markerWidth: k * 1.55,
  };
  return fitElevation({
    type: "signalPlot",
    name: "고도·수심 단면도",
    dataView: "elevationProfile",
    x: cx - width / 2 + 1.32 * fs,
    y: cy + height / 2 - fs * 0.56,
    fontSize: fs,
    strokeWidth: 1.38 * k,
    xAxis: {...axis, unit: width, title: {text: "(km)", dx: 0, dy: fs * 1.98}},
    yAxis: {...axis, unit: height, title: {text: "(m)", dx: -1.3 * fs, dy: -1.12 * fs}},
    series: [tintProfile(series, mode, 0)],
  });
}
export function profileInk(s: SampleTrace): ElevationInk {
  return !s.fill ? "outline" : s.fillSide === "below" ? "ocean" : "land";
}

export function replaceProfile(
  m: SignalPlotMark,
  i: number,
  points: DiagramPoint[],
  mode: ElevationInk,
  filledStart: boolean,
) {
  const s = m.series[i];
  if (s.kind !== "curve") return m;
  const fs = m.fontSize ?? 26;
  const previous = new Map(s.knots.map((k) => [k.x, k] as const));
  const knots = profileKnots(points, fs, filledStart).map((p, j) => {
    const old = !j ? s.knots[0] : j === points.length - 1 ? s.knots.at(-1) : previous.get(p.x);
    if (!old) return p;
    const q = {...old, ...p};
    if (p.dot && old.dot) q.dot = old.dot;
    if (old.x !== p.x || old.y !== p.y) {
      delete q.in;
      delete q.out;
      delete q.smooth;
    }
    return q;
  });
  const trace = {...(mode === profileInk(s) ? s : tintProfile(s, mode, 0)), knots};
  return fitElevation({...m, series: m.series.map((a, j) => (i === j ? trace : a))}, i);
}
