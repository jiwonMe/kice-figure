import { t as tr } from "../i18n/index.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {RadarChartMark as Chart, RadarSeries} from "./radar-types.js";
import {numericScale} from "./numeric-axis.js";
import {seriesKey} from "./series-key.js";
import {labelBox} from "../graphics/diagram-label.js";
import {printLabelWidth} from "../print/typography.js";
import {ellipse, polygon, polyline} from "../graphics/projected.js";
import {between} from "../graphics/diagram-vector.js";

const center = {x: 0, y: 0};
export const radarDashes = [[], [5.5, 3], [2, 2], [8, 2, 2, 2]];
export function radarStyle(s: RadarSeries, j: number, fs: number, sw: number) {
  const stroke = s.stroke ?? "#111111";
  return {
    stroke,
    strokeWidth: s.strokeWidth ?? sw * (j === 0 ? 2.15 : 1.55),
    dash: s.dash ?? radarDashes[j % radarDashes.length],
    radius: s.radius ?? (s.marker ? fs * 0.16 : 0),
    marker: s.marker ?? "circle",
    fill: s.markerFill ?? stroke,
  };
}
const direction = (a: number) => ({x: Math.sin(a), y: -Math.cos(a)});
export function radarDirection(m: Chart, i: number) {
  const a = ((m.rotation ?? 0) * Math.PI) / 180 + (i * 2 * Math.PI) / m.spokes.length;
  const d = direction(a),
    unit = {x: d.x * (m.aspect ?? 1), y: d.y};
  const len = Math.hypot(unit.x, unit.y);
  const normal = {x: -unit.y / len, y: unit.x / len};
  const at = (distance: number, n = 0) => ({x: unit.x * distance + normal.x * n, y: unit.y * distance + normal.y * n});
  const distance = (p: Point) => (p.x * unit.x + p.y * unit.y) / (len * len);
  return {a, unit, len, normal, at, distance};
}
export type RadarSample = Point & {i: number; j: number; value: number; distance: number};
/** Start at a missing vertex so a run through axis zero is drawn once. */
export function radarPath(points: (Point | undefined)[]) {
  const gap = points.indexOf(undefined);
  if (gap < 0) return polygon(...(points as Point[]));
  let d = "",
    run: Point[] = [];
  for (let i = 1; i <= points.length; i++) {
    const q = points[(gap + i) % points.length];
    if (q) run.push(q);
    else {
      if (run.length > 1) d += polyline(...run);
      run = [];
    }
  }
  return d;
}

type Box = Point & {width: number; height: number};

/** Find a near-right margin in the print coordinate system. Try the preferred
 * corner, the opposite corner and each clear gap above/below a label. */
function placeKey(w: number, h: number, height: number, boxes: Box[], gap: number) {
  const top = Math.min(-h, -height * 0.5),
    bottom = Math.max(h - height, -height * 0.5);
  const preferred = bottom;
  const rows = [
    preferred,
    top,
    (top + bottom) / 2,
    ...boxes.flatMap((b) => [b.y - b.height / 2 - gap - height, b.y + b.height / 2 + gap]),
  ];
  let cost = Infinity,
    result = {x: w + gap, y: preferred};
  for (const y of rows) {
    if (y < top || y > bottom) continue;
    const d = Math.max(0, y - gap, -(y + height) - gap);
    let x = w * Math.sqrt(Math.max(0, 1 - (d / h) ** 2)) + gap;
    for (const b of boxes)
      if (y + height + gap > b.y - b.height / 2 + 1e-6 && y - gap < b.y + b.height / 2 - 1e-6)
        x = Math.max(x, b.x + b.width / 2 + gap);
    const score = x + Math.abs(y - preferred) * 0.12;
    if (score < cost) {
      cost = score;
      result = {x, y};
    }
  }
  return result;
}

export function radarLayout(m: Chart) {
  const {radius, series, axis, fontSize: fs = 17, strokeWidth: sw = 1, aspect = 1, numberSpoke = 0} = m;
  const n = m.spokes.length;
  if (n < 3 || n > 24 || numberSpoke < 0 || numberSpoke >= n)
    throw RangeError(tr('방사형 그래프의 축은 3~24개입니다. 눈금을 표시할 축을 확인하세요.'));
  if (!series.length || series.length > 64) throw RangeError(tr('방사형 그래프의 계열은 1~64개입니다.'));
  const scale = numericScale(axis, radius),
    tickSize = m.tickSize ?? fs * 0.91;
  const tickLength = axis.tickLength ?? fs * 0.4;
  const extend = m.extend ?? (m.arrow ? fs * 1.32 : 0);
  const spokes = m.spokes.map((name, i) => {
    const q = radarDirection(m, i);
    const end = q.at(radius),
      tip = q.at(radius + extend / q.len);
    const {width, height} = labelBox(name, tip, fs);
    const dx = Math.sign(q.unit.x) * Math.min(1, Math.abs(q.unit.x / q.len) * 2) * (width / 2 + fs * 0.31);
    const dy = (q.unit.y / q.len) * (height / 2 + fs * 0.43);
    return {...q, i, name, end, tip, dx, dy};
  });
  const axisLine = spokes[numberSpoke];
  const ticks = scale.ticks.map((t) => {
    const {position: r, value, label} = t;
    const offset = m.tickOffsets?.[String(value)];
    const sign = m.numberSide === "right" ? 1 : -1;
    const nx = Math.abs(axisLine.normal.x);
    const amount = nx * printLabelWidth(label, tickSize) * 0.5 + Math.abs(axisLine.normal.y) * tickSize * 0.5;
    const pad = (axis.labelGap ?? fs * 0.24) + amount;
    const p = axisLine.at(r, sign * pad);
    if (r === 0) {
      p.x += (axisLine.unit.x * (axis.minLabelInset ?? fs * 0.55)) / axisLine.len;
      p.y += (axisLine.unit.y * (axis.minLabelInset ?? fs * 0.55)) / axisLine.len;
    }
    const labelAt = {x: p.x + (offset?.x ?? 0), y: p.y + (offset?.y ?? 0)};
    const anchors = r === 0 || m.ticks === "none" ? [] : m.ticks === "one" ? [axisLine] : spokes;
    const marks = anchors.map((q) => [q.at(r, -tickLength / 2), q.at(r, tickLength / 2)] as const);
    const ring =
      !(r > 0 && t.major) || m.grid === "none"
        ? undefined
        : m.grid === "circle"
          ? ellipse(center, r * aspect, r)
          : polygon(...spokes.map((q) => q.at(r)));
    return {...t, labelAt, marks, ring};
  });
  const traces = series.map((s, j) => {
    if (s.values.length !== n) throw Error(tr('{0} 계열에 축마다 값이나 빈칸을 하나씩 입력하세요.', s.name));
    const samples = s.values.map((v, i): RadarSample | undefined => {
      if (v === null) return;
      if (!Number.isFinite(v) || v < scale.min || v > scale.max)
        throw RangeError(tr('{0} · {1} 값을 축 범위 안에 놓으세요.', s.name, spokes[i].name.text));
      const distance = scale.position(v);
      return {...spokes[i].at(distance), distance, value: v, i, j};
    });
    const edge = s.edge ?? 0,
      a = samples[edge],
      b = samples[(edge + 1) % n];
    if (edge >= n) throw RangeError(tr('지시선을 연결할 변을 확인하세요.'));
    const anchor = a && b ? between(a, b, s.at ?? 0.5) : (a ?? b ?? samples.find((q) => q));
    const d = radarPath(samples);
    return {s, j, samples, edge, anchor, d, style: radarStyle(s, j, fs, sw), closed: !samples.includes(undefined)};
  });
  const keys = seriesKey(m, fs, sw, radarStyle);
  if (keys && m.autoLegend) {
    const boxes: Box[] = spokes.flatMap((q) => [
      labelBox(q.name, q.tip, fs, q.dx, q.dy),
      {...q.tip, width: fs, height: fs},
    ]);
    if (!axis.hidden) {
      for (const t of ticks)
        if (t.label) boxes.push({...t.labelAt, width: printLabelWidth(t.label, tickSize), height: tickSize});
      if (axis.title) boxes.push(labelBox(axis.title, axisLine.end, fs, fs * 1.9, 0));
    }
    for (const t of traces) if (t.s.label && t.anchor) boxes.push(labelBox(t.s.label, t.anchor, fs, fs * 2, -fs * 1.6));
    const {x, y} = placeKey(radius * aspect, radius, keys.height, boxes, fs * 0.64);
    for (const e of keys.entries) {
      e.x += x - keys.x;
      e.left += x - keys.x;
      e.y += y - keys.y;
    }
    keys.x = x;
    keys.y = y;
  }
  return {fs, sw, tickSize, scale, spokes, axisLine, ticks, traces, keys};
}
