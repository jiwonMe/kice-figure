import type {ColumnChartMark as Chart, ColumnSeries, ColumnValue, ColumnBreak} from "./column-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {labelBox} from "../graphics/diagram-label.js";
import {printLabelWidth} from "../print/typography.js";
import {xy} from "../graphics/projected.js";

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const compact = (v: number) => Number(v.toPrecision(11));
export const columnInk = ["#c8c8c8", "#777777", "#e8e8e8", "#444444", "#aaaaaa"];
export function columnScale(m: Chart) {
  const min = m.min ?? 0,
    max = m.max,
    cut = m.cut;
  const range = m.horizontal ? m.width : m.height;
  if (!(max > min && range > 0)) throw RangeError("수치축의 최댓값이 최솟값보다 커야 합니다.");
  const base = m.baseline ?? clamp(0, min, max);
  if (base < min || base > max) throw RangeError("기준값을 수치축 범위 안에 놓으세요.");
  if (cut && !(cut.at > 0 && cut.at < 1 && min < cut.low && cut.low < cut.high && cut.high < max))
    throw RangeError("생략하는 구간을 수치축 안에 놓으세요.");
  const omitted = (value: number) => !!cut && value > cut.low && value < cut.high;
  const split = (cut?.at ?? 0.5) * range;
  const level = (v: number) =>
    !cut
      ? (range * (v - min)) / (max - min)
      : v <= cut.low
        ? (split * (v - min)) / (cut.low - min)
        : v >= cut.high
          ? split + ((range - split) * (v - cut.high)) / (max - cut.high)
          : split;
  const invert = (height: number, high = false) => {
    const t = clamp(height, 0, range);
    if (!cut) return compact(min + ((max - min) * t) / range);
    if (t === split) return high ? cut.high : cut.low;
    return t < split
      ? Math.min(cut.low, compact(min + ((cut.low - min) * t) / split))
      : Math.max(cut.high, compact(cut.high + ((max - cut.high) * (t - split)) / (range - split)));
  };
  return {min, max, range, base, omitted, split, level, invert};
}

/** Accumulate positive and negative contributions separately. A zero-length
 * segment remains editable at its current baseline. */
export function columnValues(m: Chart) {
  const {base} = columnScale(m);
  return m.groups.map((group, i) => {
    let up = base,
      down = base;
    if (group.values.length !== m.series.length) throw Error("각 범주의 막대 수를 계열 수와 맞추세요.");
    return group.values.map((cell, j) => {
      if (!Number.isFinite(cell.value)) throw RangeError("막대 값을 숫자로 입력하세요.");
      const plus = cell.value >= 0;
      const start = m.mode === "stacked" ? (plus ? up : down) : base;
      const end = m.mode === "stacked" ? compact(start + cell.value) : cell.value;
      if (m.mode === "stacked") {
        if (plus) up = end;
        else down = end;
      }
      return {i, j, start, end, cell, group};
    });
  });
}

function swatch(cell: ColumnValue, series: ColumnSeries, j: number, sw: number) {
  return {
    fill: cell.fill ?? series.fill ?? columnInk[j % columnInk.length],
    stroke: cell.stroke ?? series.stroke ?? "black",
    strokeWidth: cell.strokeWidth ?? series.strokeWidth ?? sw,
    pattern: cell.pattern ?? series.pattern,
  };
}
export const columnRect = (x: number, y: number, w: number, h: number) =>
  "M" + [x, y] + "h" + w + "v" + h + "h" + -w + "Z";
function columnLegend(m: Chart, fs: number, sw: number) {
  const l = m.legend;
  if (!l) return;
  const w = l.swatchWidth ?? fs * 0.95,
    h = l.swatchHeight ?? fs * 0.68,
    space = l.rowHeight ?? fs * 1.42,
    gap = l.gap ?? fs * 0.36,
    pad = l.padding ?? fs * 0.35,
    padX = l.paddingX ?? pad;
  const entries = m.series.map((s, j) => {
    const label = s.label ?? {text: s.id};
    const lw = labelBox(label, {x: 0, y: 0}, fs).width - 4;
    const y = l.y + pad + space * ((l.reverse ? m.series.length - 1 - j : j) + 0.5);
    return {
      s,
      label,
      j,
      y,
      x: l.x + padX,
      style: swatch({value: 0}, s, j, sw),
      anchor: {x: l.x + padX + w + gap + lw / 2, y},
      lw,
    };
  });
  const width = l.width ?? padX * 2 + w + gap + Math.max(0, ...entries.map((e) => e.lw));
  const height = pad * 2 + space * entries.length;
  return {x: l.x, y: l.y, width, height, entries, w, h, space, pad, padX};
}

/** A pair of identical waves with a white knockout. Draw the marks only at
 * the axis and the columns they intersect, or across the whole panel. */
function cutBand(a: number, b: number, at: number, q: ColumnBreak, fs: number, p: (u: number, v: number) => Point) {
  const gap = q.gap ?? fs * 0.2,
    amplitude = q.amplitude ?? fs * 0.12,
    wavelength = q.wavelength ?? fs * 1.85;
  const steps = clamp(Math.ceil((2 * (b - a)) / wavelength), 1, 512);
  const start = a,
    k = (b - a) / steps;
  const point = (i: number, h: number) => xy(p(start + k * i, at + h));
  const trace = (offset: number, reverse = false) => {
    let d = point(reverse ? steps : 0, offset);
    for (let n = 0; n < steps; n++) {
      const i = reverse ? steps - 1 - n : n,
        y = offset + ((i % 2 ? 1 : -1) * 4 * amplitude) / 3;
      d +=
        "C" +
        point(i + (reverse ? 2 : 1) / 3, y) +
        " " +
        point(i + (reverse ? 1 : 2) / 3, y) +
        " " +
        point(i + (reverse ? 0 : 1), offset);
    }
    return d;
  };
  const high = trace(gap / 2),
    low = trace(-gap / 2);
  return {start: a, end: b, mask: "M" + high + "L" + trace(-gap / 2, true) + "Z", d: "M" + high + "M" + low};
}

export function columnLayout(m: Chart) {
  const scale = columnScale(m);
  const {base, level, range, split, omitted, min, max} = scale;
  const horizontal = m.horizontal ?? false;
  const extent = horizontal ? m.height : m.width;
  const fs = m.fontSize ?? 18,
    sw = m.strokeWidth ?? 1;
  const n = m.groups.length,
    count = m.series.length;
  if (!n || !count || count * n > 4096) throw RangeError("막대는 1개 이상 4096개 이하로 구성하세요.");
  if (new Set(m.series.map((s) => s.id)).size !== count) throw Error("계열 이름은 서로 달라야 합니다.");
  if (omitted(base)) throw RangeError("기준값을 생략할 수 없습니다.");
  const p = (u: number, v: number): Point => (horizontal ? {x: v, y: -u} : {x: u, y: -v});
  const project = (dx: number, dy: number) => (horizontal ? {u: -dy, v: dx} : {u: dx, v: -dy});
  const pitch = extent / n,
    sideBySide = m.mode === "stacked" ? 1 : count;
  const gap = sideBySide > 1 ? (m.gap ?? (0.12 * pitch) / sideBySide) : 0;
  const barWidth =
    m.barWidth ?? Math.max(pitch / (sideBySide * 20), (pitch * 0.68 - gap * (sideBySide - 1)) / sideBySide);
  const groupWidth = (barWidth + gap) * sideBySide - gap;
  const groups = columnValues(m).map((row, i) => {
    const group = m.groups[i];
    const fraction = group.at ?? (i + 0.5) / n;
    const u = extent * (horizontal ? 1 - fraction : fraction);
    const anchor = p(u, 0);
    const labelWidth = group.label ? labelBox(group.label, anchor, fs).width : 0;
    const dx = horizontal ? -labelWidth / 2 - fs * 0.25 : 0,
      dy = horizontal ? 0 : fs * 0.83;
    const bars = row.map(({start, end, cell, j}) => {
      const series = m.series[j];
      const along = u + (j - (count - 1) / 2) * (sideBySide === 1 ? 0 : barWidth + gap);
      if (end < min || end > max) throw RangeError("모든 막대 값이 수치축 범위에 들어오도록 설정하세요.");
      if (omitted(end)) throw RangeError("막대 끝의 값이 있는 구간은 생략할 수 없습니다.");
      const low = level(start),
        high = level(end),
        len = Math.abs(high - low);
      const at = p(along, high),
        foot = p(along, low),
        center = p(along, (low + high) / 2);
      const w = horizontal ? len : barWidth,
        h = horizontal ? barWidth : len;
      const x = center.x - w / 2,
        y = center.y - h / 2;
      const style = swatch(cell, series, j, sw);
      const show = cell.showValue ?? (m.showValues && (m.mode !== "stacked" || len > 0));
      const value = cell.label?.text ?? String(cell.value).replace(/^-/, "−");
      const size = cell.label?.fontSize ?? m.valueSize ?? fs;
      const side = end >= start ? 1 : -1;
      const middle = m.mode === "stacked";
      const span = horizontal ? printLabelWidth(value, size) / 2 + fs * 0.2 : size * 0.65;
      const offset = p(0, middle ? 0 : side * span);
      let anchor = middle ? center : at;
      if (middle && m.cut && !cell.label && Math.min(low, high) < split && Math.max(low, high) > split) {
        const edge = Math.abs(high - split) > Math.abs(low - split) ? high : low;
        anchor = p(along, (split + edge) / 2);
      }
      const label = {show: !!cell.label || !!show, value, anchor, size, offset};
      return {
        x,
        y,
        w,
        h,
        center,
        at,
        foot,
        along,
        low,
        high,
        i,
        j,
        style,
        cell,
        series,
        start,
        end,
        label,
        d: columnRect(x, y, w, h),
      };
    });
    return {group, i, u, anchor, dx, dy, bars};
  });
  const bars = groups.flatMap((g) => g.bars);
  const divisions = m.divisions ?? 4;
  const entries: NonNullable<Chart["ticks"]> =
    m.ticks ??
    Array.from({length: divisions ? divisions + 1 : 0}, (_, i) => {
      const at = compact(min + ((max - min) * i) / divisions);
      return {at, label: {text: String(at).replace(/^-/, "−")}};
    });
  const ticks = entries.flatMap((t, i) => {
    if (omitted(t.at) || t.at < min || t.at > max) return [];
    const v = level(t.at),
      anchor = p(0, v);
    const length = t.length ?? (t.at === min || t.at === max || t.at === base ? 0 : (m.tickLength ?? fs * 0.35));
    const neg = t.side === "negative" || t.side === "both";
    const a = p(neg ? -length : 0, v),
      b = p(t.side === "negative" ? 0 : length, v);
    const width = t.label ? labelBox(t.label, anchor, fs).width - 4 : 0;
    const dx = horizontal ? 0 : -width / 2 - fs * 0.22 - (neg ? length : 0),
      dy = horizontal ? fs * 0.83 + (neg ? length : 0) : 0;
    return [{t, i, a, b, anchor, dx, dy, v, length}];
  });
  const cut = m.cut;
  const breaks: ReturnType<typeof cutBand>[] = [];
  if (cut) {
    if (cut.span === "bars") {
      const margin = fs * 0.22;
      breaks.push(cutBand(-margin, margin, split, {...cut, wavelength: margin * 2}, fs, p));
      const seen = new Set<number>();
      for (const b of bars) {
        if (seen.has(b.along) || Math.max(b.high, b.low) <= split || Math.min(b.high, b.low) >= split) continue;
        seen.add(b.along);
        breaks.push(cutBand(b.along - barWidth / 2 - margin, b.along + barWidth / 2 + margin, split, cut, fs, p));
      }
    } else breaks.push(cutBand(-sw, extent + sw, split, cut, fs, p));
  }
  const valueTitle = {at: p(0, range), offset: horizontal ? {x: fs * 1.8, y: fs * 0.8} : {x: -fs * 1.75, y: fs * 0.45}};
  const groupTitle = {at: p(extent, 0), offset: horizontal ? {x: -fs, y: -fs} : {x: fs, y: fs * 0.85}};
  return {
    ...scale,
    fs,
    sw,
    horizontal,
    p,
    project,
    pitch,
    extent,
    groupWidth,
    gap,
    barWidth,
    groups,
    bars,
    ticks,
    breaks,
    valueTitle,
    groupTitle,
    legend: columnLegend(m, fs, sw),
  };
}
