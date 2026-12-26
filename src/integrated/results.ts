import { t as tr } from "../i18n/index.js";
import {caption, ordered, yTick} from "../authoring/measure.js";
import {type Panel} from "../authoring/model.js";
import {label, plot} from "../authoring/plot.js";
import {observationScale} from "../authoring/science/observations.js";
import {gridTable} from "../authoring/table.js";
import type {SignalKnot, SignalPlotMark, SampleTrace} from "../charts/signal-types.js";
import {printLabelWidth} from "../print/typography.js";
import {definition, type ExperimentId, type LabState} from "./catalog.js";
import {detail, range} from "./common.js";
import {atFraction, formatted, heading, positionAt, positions, type Run} from "./model.js";
import {sceneWidth} from "./picture.js";

// Simplify in page coordinates, after choosing the axes. A densely sampled
// physical model should still yield a manageable number of editable points.
function simplify(data: SignalKnot[], sx: number, sy: number): SignalKnot[] {
  if (data.length < 3) return data;
  if (data.some(p => p.breakBefore)) {
    const pieces: SignalKnot[][] = [];
    for (const p of data) {
      if (!pieces.length || p.breakBefore) pieces.push([]);
      pieces.at(-1)!.push(p);
    }
    return pieces.flatMap((piece, i) => {
      const kept = simplify([{x: piece[0].x, y: piece[0].y}, ...piece.slice(1)], sx, sy);
      if (i) kept[0].breakBefore = true;
      return kept;
    });
  }
  const keep = new Set([0, data.length - 1]);
  const work = [[0, data.length - 1]];
  while (work.length) {
    const [a, b] = work.pop()!;
    const p = data[a], q = data[b];
    const x = (q.x - p.x) * sx, y = (q.y - p.y) * sy, length = Math.hypot(x, y);
    let best = 0.24, index = -1;
    for (let i = a + 1; i < b; i++) {
      const u = (data[i].x - p.x) * sx, v = (data[i].y - p.y) * sy;
      const d = length ? Math.abs(x * v - y * u) / length : Math.hypot(u, v);
      if (d > best) { best = d; index = i; }
    }
    if (index < 0) continue;
    keep.add(index);
    work.push([a, index], [index, b]);
  }
  return data.filter((_, i) => keep.has(i));
}

export const chartFrame = {x: 69, y: 43, w: 376, h: 131, stride: sceneWidth / 2};
const short = (v: number) => +v.toPrecision(9);

function curve(id: ExperimentId, run: Run, index: number, xs: number[], ref: boolean): SampleTrace {
  const q = run.quantities[index], discrete = definition(id).axis.discrete;
  const points: SignalKnot[] = [];
  for (const x of xs) {
    const y = short(run.read(x)[index]);
    if (q.step && points.length) {
      const last = points.at(-1)!;
      if (last.y === y && x !== xs.at(-1)) continue;
      if (last.y !== y) points.push({x: short(x), y: last.y});
    }
    points.push({x: short(x), y});
  }
  return {kind: "curve", id: ref ? "reference" : "current", name: ref ? "기준" : "현재", knots: points,
    strokeWidth: ref ? 1.7 : 2.05, ...(ref && {dash: [7, 4], stroke: "#777"}),
    ...(discrete && {dot: ref ? 3.8 : 2.75, markerFill: ref ? "white" : "black"})};
}

type Limits = {min: number; max: number; ticks: number[]};
type Chart = {
  series: SampleTrace[]; axis: {from: number; to: number; discrete?: boolean};
  title: string; horizontal: string; xs: number[]; scale: Limits; position?: number;
};

export function resultGraph(i: number, chart: Chart): SignalPlotMark {
  const {series, axis, title, horizontal, xs, scale, position} = chart;
  const {x, y, w, h, stride} = chartFrame;
  const sx = w / (axis.to - axis.from), sy = h / (scale.max - scale.min);
  if (!axis.discrete) for (const t of series) t.knots = simplify(t.knots, sx, sy);
  const ticks = xs.map(at => ({at, label: label(caption(at), 0, 15)}));
  const titleWidth = printLabelWidth(title, 18);
  const [m] = plot(title.split(" (")[0] + " 그래프",
    {min: axis.from, max: axis.to, title: label(horizontal, -w / 2, 38, 17), ticks,
      crossAt: "min", strokeWidth: 1.15, arrow: false},
    {min: scale.min, max: scale.max, ticks: ordered([0, ...scale.ticks]).map(yTick),
      crossAt: "min", arrow: false, title: label(title, titleWidth / 2 - 6, -25, 18)},
    series, {fontSize: 16}, w, h).marks as SignalPlotMark[];
  delete m.origin;
  m.x = x + i * stride - axis.from * sx;
  m.y = y + scale.max * sy;
  if (series.length > 1) m.legend = {x: axis.from * sx + w - 152, y: -scale.max * sy - 42,
    frame: false, columns: 2, fontSize: 15, swatchWidth: 25, gap: 6};
  if (scale.min < 0 && scale.max > 0)
    m.guides = [{from: {x: axis.from * sx, y: 0}, to: {x: axis.to * sx, y: 0},
      stroke: "#888", dash: [4, 4], strokeWidth: 0.9}];
  return position === undefined ? m : withReading(m, position);
}

export function withReading(m: SignalPlotMark, position: number): SignalPlotMark {
  return {...m, xAxis: {...m.xAxis, ticks: [...m.xAxis.ticks ?? [], {at: position, length: 0,
    reading: {series: "current", project: false, dot: 3.35, strokeWidth: 1, dash: [4, 3]}}]}};
}

// Use a common unit for both curves. A low-conductivity sample can put
// the bulb's power in the nanowatt range, below the editor's tick precision.
export function displayUnit(unit: string, peak: number) {
  if (peak > 0 && peak < 0.01 && (unit === "mW" || unit === "mA")) {
    return peak < 0.00001 ? {unit: "n" + unit[1], factor: 1e6} : {unit: "µ" + unit[1], factor: 1e3};
  }
  return {unit, factor: 1};
}

export function graphs(id: ExperimentId, run: Run, baseline?: Run, position?: number) {
  const {axis} = definition(id);
  const xs = positions(id, run, baseline);
  const factors: number[] = [];
  const marks = [0, 1].map(i => {
    const q = run.quantities[i];
    const series = [...baseline ? [curve(id, baseline, i, xs, true)] : [], curve(id, run, i, xs, false)];
    const values = series.flatMap(t => t.knots.map(k => k.y));
    const {unit, factor} = displayUnit(q.unit, Math.max(...values.map(Math.abs)));
    factors.push(factor);
    if (factor !== 1) for (const t of series) for (const k of t.knots) k.y = short(k.y * factor);
    const scale = observationScale(values.map(y => y * factor));
    return resultGraph(i, {series, axis, title: heading({...q, unit}), horizontal: heading(axis),
      scale, xs: range(5).map(k => atFraction(id, k / 4)), position});
  });
  return {marks, width: sceneWidth, height: 230, factors};
}

/** The automatic sheet contains the cursor, endpoints and key events. A
 * user can pin specific positions instead, without resampling the plot. */
export function observations(state: LabState, run: Run) {
  const {experiment: id, position, readings} = state;
  if (readings?.length) return ordered(readings.map(x => positionAt(id, x)));
  const {from, to} = definition(id).axis;
  const selected = [from, to];
  for (const t of [position, ...run.events.map(e => e.at), ...[0.5, 0.25, 0.75, 0.125, 0.875].map(f => atFraction(id, f))]) {
    if (selected.length === 5) break;
    if (t >= from && t <= to && selected.every(x => Math.abs(t - x) > 1e-6)) selected.push(t);
  }
  return ordered(selected);
}

export function readingsTable(state: LabState, run: Run): Panel {
  const {axis} = definition(state.experiment);
  const data = observations(state, run).map(t => [
    detail(t, axis.discrete ? 0 : 4), ...run.read(t).map((v, i) => formatted(run.quantities[i], v, t)),
  ]);
  return resultTable("측정 결과표", [heading(axis), ...run.quantities.map(heading)], data);
}

export function resultTable(name: string, headers: string[], data: string[][]): Panel {
  const panel = gridTable(name, [headers, ...data], 1, 0, 17);
  const m = panel.marks[0];
  if (m.type !== "table" || !m.columns) throw Error(tr('측정표를 구성할 수 없습니다.'));
  const extra = (sceneWidth - 48 - panel.width) / m.columns.length;
  for (const col of m.columns) col.width = col.width! + extra;
  m.x = 26;
  m.y = 6;
  for (const [i, row] of m.rows!.entries()) row.height = i ? 30 : 36;
  return {marks: [m], width: sceneWidth, height: 48 + data.length * 30};
}
