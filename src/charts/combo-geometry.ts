import type {ComboChartMark as Chart, ComboAxis, ComboSeries, ComboSide} from "./combo-types.js";
import {compact, clamp, columnInk} from "./column-geometry.js";
import {printLabelWidth} from "../print/typography.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export function comboScale(axis: ComboAxis, height: number) {
  const {min = 0, max} = axis;
  if (!(max > min && height > 0 && Number.isFinite(max - min)))
    throw RangeError("세로축 최댓값은 최솟값보다 커야 합니다.");
  const step = axis.step ?? (max - min) / 5;
  const s = axis.subdivisions ?? 1;
  const interval = step / s;
  if (!(interval > 0 && (max - min) / interval < 512)) throw RangeError("눈금이 너무 많습니다. 간격을 늘려 주세요.");
  const y = (value: number) => (value === min ? 0 : (-height * (value - min)) / (max - min));
  const invert = (px: number) => compact(min - (px * (max - min)) / height);
  const ticks: {value: number; y: number; major: boolean; label: string}[] = [];
  for (let i = 0; i <= Math.floor((max - min) / interval + 1e-8); i++) {
    const value = compact(min + i * interval);
    const normalized = Math.abs(value) < 1e-10 * step ? 0 : value;
    const major = i % s === (axis.labelOffset ?? 0) % s;
    ticks.push({
      value: normalized,
      y: y(normalized),
      major,
      label:
        major && (!axis.hideZero || normalized !== 0)
          ? (axis.labels?.[String(normalized)] ?? String(normalized).replace("-", "−"))
          : "",
    });
  }
  return {min, max, step, interval, base: clamp(0, min, max), y, invert, ticks};
}

export function comboStyle(s: ComboSeries, j: number, fs: number, sw: number) {
  const bar = s.kind === "bar";
  return {
    stroke: s.stroke ?? "#111111",
    strokeWidth: s.strokeWidth ?? (bar ? sw * 0.85 : sw * 1.85),
    fill: s.fill ?? (bar ? columnInk[j % columnInk.length] : "#111111"),
    radius: s.radius ?? (s.kind === "point" || s.marker ? fs * 0.19 : 0),
    marker: s.marker ?? "circle",
    pattern: s.pattern,
  };
}

function comboKey(m: Chart, fs: number, sw: number) {
  const l = m.legend;
  if (!l) return;
  const rows = m.series.map((s, j) => ({s, j})).filter(({s}) => !s.hideLegend);
  if (!rows.length) return;
  let size = l.fontSize ?? fs * 0.88;
  const n = Math.min(rows.length, l.columns ?? 1);
  const w = l.swatchWidth ?? size * 0.95,
    h = l.swatchHeight ?? size * 0.63,
    gap = l.gap ?? size * 0.33;
  const heights = l.rowHeight ?? size * 1.4,
    pad = l.padding ?? size * 0.4;
  const widths = Array<number>(n).fill(0);
  // A single final entry often names a second measure for the whole graph.
  // Let it use the entire last row without pushing the first row's keys apart.
  let lastRow = 0;
  rows.forEach(({s}, k) => {
    const slot = k % n;
    const span = w + gap + printLabelWidth(s.name, size);
    if (n > 1 && k === rows.length - 1 && slot === 0) lastRow = span;
    else widths[slot] = Math.max(widths[slot], span);
  });
  // A renamed series can be longer than the fixed frame. Retain the
  // swatches and compress labels by at most 20%, then widen the frame.
  const fixed = w + gap;
  const overhead = 2 * pad + (n - 1) * gap * 2;
  if (l.width) {
    const text = widths.reduce((a, b) => a + b - fixed, 0);
    const ratio = Math.max(
      0.8,
      Math.min(
        1,
        text > 0 ? (l.width - overhead - fixed * n) / text : 1,
        lastRow > fixed ? (l.width - 2 * pad - fixed) / (lastRow - fixed) : 1,
      ),
    );
    if (ratio < 1) {
      size *= ratio;
      for (let k = 0; k < n; k++) widths[k] = fixed + (widths[k] - fixed) * ratio;
      if (lastRow) lastRow = fixed + (lastRow - fixed) * ratio;
    }
  }
  const min = widths.reduce((a, b) => a + b, 0) + overhead;
  const width = Math.max(l.width ?? 0, min, lastRow + 2 * pad),
    height = heights * Math.ceil(rows.length / n) + pad * 2;
  // Reserve a half-gap of any spare width for print font substitution.
  const space = n === 1 ? 0 : 2 * gap + (width - min) / (n - 0.5);
  const entries = rows.map(({s, j}, k) => {
    const x = l.x + pad + widths.slice(0, k % n).reduce((sum, value) => sum + value + space, 0);
    const y = l.y + pad + heights * (Math.floor(k / n) + 0.5);
    return {x, y, s, j, style: comboStyle(s, j, fs, sw), left: x + w + gap};
  });
  return {x: l.x, y: l.y, entries, w, h, width, height, size};
}

export type ComboSample = DiagramPoint & {
  j: number;
  i: number;
  base: number;
  value: number;
  end: number;
  start: number;
  side: ComboSide;
};

/** One slot per category. Bars stacked on opposite scales never share a sum. */
export function comboLayout(m: Chart) {
  const {width, height, categories, series, fontSize: fs = 17, strokeWidth: sw = 1} = m;
  const n = categories.length,
    inset = m.inset ?? 0.5;
  if (!n || !series.length || n * series.length > 65536)
    throw Error("범주와 계열을 넣고 전체 자료를 65,536칸 이내로 맞추세요.");
  const step = width / (n === 1 ? 1 : n - 1 + 2 * inset);
  const center = (k: number) => (n === 1 ? width / 2 : step * (k + inset));
  const left = comboScale(m.left, height);
  const right = m.right ? comboScale(m.right, height) : undefined;
  const axes = {left, right};
  const sideOf = (s: ComboSeries) => s.axis ?? "left";
  if (m.stacked && series.some((s) => s.kind === "bar" && axes[sideOf(s)]?.base))
    throw Error("누적 막대의 축 범위에 0을 포함하세요.");
  const slot = (s: ComboSeries, j: number) => (m.stacked ? sideOf(s) : j);
  const slots = Array.from(new Set(series.flatMap((s, j) => (s.kind === "bar" ? [slot(s, j)] : []))));
  const count = slots.length || 1;
  const gap = m.barGap ?? (step * 0.04) / count;
  const bar = m.barWidth ?? Math.max(step * 0.05, (step * 0.72 - gap * (count - 1)) / count);
  const stacks = categories.map(() => ({
    left: {up: left.base, down: left.base},
    right: {up: right?.base ?? 0, down: right?.base ?? 0},
  }));
  const traces = series.map((s, j) => {
    const side = sideOf(s),
      scale = axes[side];
    if (!scale) throw Error("오른쪽 축을 사용하는 계열에는 오른쪽 축의 범위가 필요합니다.");
    if (s.values.length !== n) throw Error(s.name + " 계열의 값 개수를 범주 " + n + "개와 맞추세요.");
    const xOffset = s.kind === "bar" ? (slots.indexOf(slot(s, j)) - (count - 1) / 2) * (bar + gap) : 0;
    const style = comboStyle(s, j, fs, sw);
    const samples = s.values.map((value, i): ComboSample | undefined => {
      if (value === null) return;
      if (!Number.isFinite(value)) throw Error("계열 값은 숫자 또는 빈칸이어야 합니다.");
      const acc = stacks[i][side],
        dir = value < 0 ? "down" : "up";
      const stacked = m.stacked && s.kind === "bar";
      const start = stacked ? acc[dir] : scale.base;
      const end = stacked ? compact(start + value) : value;
      if (stacked) acc[dir] = end;
      if (end < scale.min - 1e-8 || end > scale.max + 1e-8)
        throw Error(
          i + 1 + "번째 " + s.name + " 값이 " + (side === "left" ? "왼쪽" : "오른쪽") + " 축의 범위를 벗어납니다.",
        );
      return {i, j, x: center(i) + xOffset, y: scale.y(end), value, side, start, end, base: scale.y(start)};
    });
    return {s, j, scale, side, style, samples};
  });
  const keys = comboKey(m, fs, sw);
  const categorySize = m.categorySize ?? fs,
    leading = m.categoryLeading ?? categorySize * 1.1,
    categoryY = (m.categoryGap ?? fs * 0.35) + categorySize * 0.5;
  const spots = categories.map((name, i) => ({name, i, x: center(i), y: categoryY, lines: name.split("\n")}));
  const titles = {
    left: {x: -fs * 0.82, y: -height - fs * 1.35},
    right: {x: width + fs * 0.82, y: -height - fs * 1.35},
    title: {x: width / 2, y: -height - fs * 1.55},
    categoryTitle: {x: width + fs * 0.9, y: categoryY},
  };
  return {width, height, axes, traces, spots, fs, sw, bar, gap, step, center, keys, categorySize, leading, titles};
}

/** Hermite interpolation with sign-limited slopes for evenly spaced categories.
 * A monthly maximum stays at its measured value. Nulls split the curve. */
export function comboCurve(samples: (DiagramPoint | undefined)[], method: ComboSeries["interpolation"]) {
  let path = "";
  const slope = (i: number) => {
    const p = samples[i - 1],
      q = samples[i]!,
      r = samples[i + 1];
    if (!p) return r ? r.y - q.y : 0;
    if (!r) return q.y - p.y;
    const a = q.y - p.y,
      b = r.y - q.y;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  for (const [i, p] of samples.entries()) {
    if (!p) continue;
    const a = samples[i - 1];
    if (!a) {
      path += "M" + [p.x, p.y];
      continue;
    }
    if (method === "step") path += "H" + p.x + "V" + p.y;
    else if (method === "smooth") {
      const u = (p.x - a.x) / 3;
      path += "C" + [a.x + u, a.y + slope(i - 1) / 3, p.x - u, p.y - slope(i) / 3, p.x, p.y];
    } else path += "L" + [p.x, p.y];
  }
  return path;
}
