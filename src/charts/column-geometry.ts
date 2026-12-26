import { t as tr } from "../i18n/index.js";
import type {ColumnChartMark as Chart, ColumnSeries, ColumnValue} from "./column-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {displayShare, percentage, rowTotal, liftShares} from "./column-share.js";
import {labelBox} from "../graphics/diagram-label.js";
import {printLabelWidth} from "../print/typography.js";
import {axisRange, compact, cutBand} from "./axis-break.js";
export {clamp, compact} from "./axis-break.js";

export const columnInk = ["#c8c8c8", "#777777", "#e8e8e8", "#444444", "#aaaaaa"];
export const stackedColumns = (m: Chart) => m.mode === "stacked" || m.mode === "percent";
export function columnScale(m: Chart) {
  if (m.mode === "percent") return axisRange(0, 100, m.horizontal ? m.width : m.height, 0, m.cut);
  return axisRange(m.min ?? 0, m.max, m.horizontal ? m.width : m.height, m.baseline, m.cut);
}

/** Accumulate positive and negative contributions separately. A zero-length
 * segment remains editable at its current baseline. */
export function columnValues(m: Chart) {
  const {base} = columnScale(m);
  return m.groups.map((group, i) => {
    const total = m.mode === "percent" ? rowTotal(group.values) : undefined;
    let cumulative = 0;
    let up = base,
      down = base;
    if (group.values.length !== m.series.length) throw Error(tr('각 범주의 막대 수를 계열 수와 맞추세요.'));
    return group.values.map((cell, j) => {
      if (!Number.isFinite(cell.value)) throw RangeError(tr('막대 값을 숫자로 입력하세요.'));
      if (total !== undefined) {
        const start = percentage(cumulative, total);
        cumulative += cell.value;
        const end = percentage(cumulative, total);
        return {i, j, start, end, cell, group};
      }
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
/** Legend order is keyed by series IDs. Reordering a key never touches
 * the data column, stack order, pattern or editable label owner. */
export function columnLegend(m: Chart, fs = m.fontSize ?? 18, sw = m.strokeWidth ?? 1) {
  const l = m.legend;
  if (!l || !m.series.length) return;
  const w = l.swatchWidth ?? fs * 0.95,
    h = l.swatchHeight ?? fs * 0.68,
    space = l.rowHeight ?? fs * 1.42,
    gap = l.gap ?? fs * 0.36,
    pad = l.padding ?? fs * 0.35,
    padX = l.paddingX ?? pad,
    gutter = l.columnGap ?? fs * 0.9,
    columns = Math.min(m.series.length, Math.max(1, l.columns ?? 1));
  const index = new Map(m.series.map((s, j) => [s.id, j]));
  const order = [...new Set([...(l.order ?? []), ...index.keys()])].filter((id) => index.has(id));
  if (l.reverse) order.reverse();
  const widths = Array<number>(columns).fill(0);
  let last = 0;
  const rows = order.map((id, i) => {
    const j = index.get(id)!,
      s = m.series[j],
      label = s.label ?? {text: id};
    const lw = labelBox(label, {x: 0, y: 0}, fs).width - 4;
    const col = i % columns,
      row = Math.floor(i / columns);
    // A single long final category (e.g. "신·재생 및 기타") can use a full row.
    if (i === order.length - 1 && col === 0 && columns > 1) last = w + gap + lw;
    else widths[col] = Math.max(widths[col], w + gap + lw);
    return {s, label, j, row, col, style: swatch({value: 0}, s, j, sw), lw};
  });
  const occupied = widths.reduce((sum, v) => sum + v, 0) + gutter * (columns - 1);
  const minimum = padX * 2 + Math.max(last, occupied);
  const width = columns === 1 ? (l.width ?? minimum) : Math.max(l.width ?? 0, minimum);
  const height = pad * 2 + space * Math.ceil(rows.length / columns);
  const stride = gutter + (width - 2 * padX - occupied) / Math.max(1, columns - 1);
  const starts = [l.x + padX];
  for (let c = 1; c < columns; c++) starts.push(starts[c - 1] + widths[c - 1] + stride);
  const entries = rows.map((r) => {
    const x = starts[r.col],
      y = l.y + pad + space * (r.row + 0.5);
    return {...r, x, y, anchor: {x: x + w + gap + r.lw / 2, y}};
  });
  return {x: l.x, y: l.y, width, height, minimum, entries, w, h, space, pad, padX, order, columns, gutter};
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
  if (!n || !count || count * n > 4096) throw RangeError(tr('막대는 1개 이상 4096개 이하로 구성하세요.'));
  if (new Set(m.series.map((s) => s.id)).size !== count) throw Error(tr('계열 이름은 서로 달라야 합니다.'));
  if (omitted(base)) throw RangeError(tr('기준값을 생략할 수 없습니다.'));
  const p = (u: number, v: number): Point => (horizontal ? {x: v, y: -u} : {x: u, y: -v});
  const project = (dx: number, dy: number) => (horizontal ? {u: -dy, v: dx} : {u: dx, v: -dy});
  const pitch = extent / n,
    sideBySide = stackedColumns(m) ? 1 : count;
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
      if (end < min || end > max) throw RangeError(tr('모든 막대 값이 수치축 범위에 들어오도록 설정하세요.'));
      if (omitted(end)) throw RangeError(tr('막대 끝의 값이 있는 구간은 생략할 수 없습니다.'));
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
      const show = cell.showValue ?? (m.showValues && (!stackedColumns(m) || len > 0));
      const value =
        cell.label?.text ?? (m.mode === "percent" ? displayShare(end - start) : String(cell.value).replace(/^-/, "−"));
      const size = cell.label?.fontSize ?? m.valueSize ?? fs;
      const side = end >= start ? 1 : -1;
      const middle = stackedColumns(m);
      const span = horizontal ? printLabelWidth(value, size) / 2 + fs * 0.2 : size * 0.65;
      const offset = p(0, middle ? 0 : side * span);
      let anchor = middle ? center : at;
      if (middle && m.cut && !cell.label && Math.min(low, high) < split && Math.max(low, high) > split) {
        const edge = Math.abs(high - split) > Math.abs(low - split) ? high : low;
        anchor = p(along, (split + edge) / 2);
      }
      if (cell.label && cell.labelSide) {
        const direction = horizontal ? (center.x < m.width / 2 ? 1 : -1) : center.y < -m.height / 2 ? 1 : -1;
        const s = cell.labelSide === "before" ? -1 : 1;
        const {width, height} = labelBox(cell.label, anchor, size);
        offset.x = horizontal ? direction * (width / 2 + size) : s * (barWidth / 2 + width / 2 + size * 0.85);
        offset.y = horizontal ? s * (barWidth / 2 + height / 2 + size * 0.42) : direction * (height / 2 + size);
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
    if (m.mode === "percent") liftShares(bars, horizontal, barWidth, range);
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
  const categoryLength = Math.min(range, m.categoryTickLength ?? 0);
  const centers = categoryLength > 0 ? [...new Set(groups.map((g) => g.u))].sort((a, b) => a - b) : [];
  const separators = centers.slice(1).map((end, i) => {
    const u = (centers[i] + end) / 2;
    return {a: p(u, 0), b: p(u, categoryLength), length: categoryLength};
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
  const title = {at: {x: m.width * 0.5, y: -m.height}, offset: {x: 0, y: -fs * 1.55}};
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
    separators,
    breaks,
    title,
    valueTitle,
    groupTitle,
    legend: columnLegend(m, fs, sw),
  };
}
