import type {ColumnChartMark as Chart, ColumnGroup, ColumnSeries} from "./column-types.js";
import {clamp, compact, columnLayout, columnScale, columnValues, columnInk} from "./column-geometry.js";
import {nextId} from "../science-edit.js";
import {address, parseClipboard, type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";

export type ColumnTool = "plotColumns";
export const columnDefaults = {
  categoryCount: 3,
  seriesCount: 1,
  columnsStack: false,
  columnsHorizontal: false,
  numbers: true,
};
export function draftColumns(
  x: number,
  y: number,
  dx: number,
  dy: number,
  fs: number,
  sw: number,
  style: typeof columnDefaults & {maxY?: number; grid?: boolean; divisions?: number; ticks?: boolean} = columnDefaults,
  shift = false,
  alt = false,
): Chart {
  const click = Math.hypot(dx, dy) < 3;
  let w = click ? fs * 14 : Math.max(fs * 3, Math.abs(dx)),
    h = click ? fs * 9 : Math.max(fs * 3, Math.abs(dy));
  if (!click && shift) w = h = Math.max(w, h);
  if (alt && !click) {
    w *= 2;
    h *= 2;
  }
  const s = style.seriesCount,
    n = style.categoryCount;
  if (n * s > 4096) throw Error("막대는 4096개까지 추가할 수 있습니다.");
  const series: ColumnSeries[] = Array.from({length: s}, (_, j) => ({
    id: "S" + (j + 1),
    label: {text: "계열 " + (j + 1)},
    fill: columnInk[j % columnInk.length],
  }));
  const groups: ColumnGroup[] = Array.from({length: n}, (_, i) => ({
    label: {text: categoryName(i)},
    values: series.map(() => ({value: 0})),
  }));
  return {
    type: "columnChart",
    x: x - (click || alt ? w / 2 : dx < 0 ? w : 0),
    y: y + (click || alt ? h / 2 : dy > 0 ? h : 0),
    width: w,
    height: h,
    fontSize: fs,
    strokeWidth: sw,
    max: style.maxY ?? 100,
    divisions: style.ticks === false ? 0 : (style.divisions ?? 4),
    grid: style.grid,
    showValues: style.numbers,
    mode: style.columnsStack ? "stacked" : "grouped",
    horizontal: style.columnsHorizontal,
    series,
    groups,
  };
}
export function makeColumn(x: number, y: number, unit = 1): Chart {
  const m = draftColumns(x, y, 0, 0, 18 * unit, 1.05 * unit, {...columnDefaults, seriesCount: 2, numbers: false});
  m.groups.forEach((g, i) => {
    g.values[0].value = [53, 42, 78][i];
    g.values[1].value = [36, 74, 45][i];
  });
  return m;
}
const categoryName = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));

export function columnPart(m: Chart, key: string) {
  const [kind, row, col] = key.split(":"),
    i = Number(row),
    j = Number(col);
  if (kind === "cell" && m.groups[i]?.values[j]) return {kind, i, j} as const;
  if (kind === "group" && m.groups[i]) return {kind, i, j} as const;
  if (kind === "series" && m.series[i]) return {kind, i, j} as const;
  if (kind === "tick" && m.ticks?.[i]) return {kind, i, j} as const;
  if (
    (kind === "legend" && m.legend) ||
    (kind === "cut" && m.cut) ||
    (kind === "valueTitle" && m.valueTitle) ||
    (kind === "groupTitle" && m.groupTitle) ||
    kind === "axes" ||
    kind === "paint" ||
    kind === "chart"
  )
    return {kind, i, j} as const;
}
export function removeColumnPart(m: Chart, key: string): Chart {
  const p = columnPart(m, key);
  if (!p) return m;
  const {kind, i, j} = p;
  const next = structuredClone(m);
  if (kind === "cell") {
    const c = next.groups[i].values[j];
    c.value = m.mode === "stacked" ? 0 : columnScale(m).base;
    delete c.label;
    c.showValue = false;
  } else if (kind === "group" && m.groups.length > 1) next.groups.splice(i, 1);
  else if (kind === "series" && m.series.length > 1) {
    next.series.splice(i, 1);
    next.groups.forEach((g) => g.values.splice(i, 1));
  } else if (kind === "tick") next.ticks!.splice(i, 1);
  else if (kind === "legend" || kind === "cut" || kind === "valueTitle" || kind === "groupTitle") delete next[kind];
  else return m;
  return fitColumnDomain(next);
}
function increase(m: Chart, kind: "group" | "series") {
  if (kind === "series") {
    const id = nextId(m.series, "S");
    m.series.push({id, label: {text: "계열 " + id.slice(1)}, fill: columnInk[m.series.length % columnInk.length]});
    for (const group of m.groups) group.values.push({value: m.mode === "stacked" ? 0 : columnScale(m).base});
  } else {
    const names = new Set(m.groups.map((g) => g.label?.text));
    let i = m.groups.length;
    while (names.has(categoryName(i))) i++;
    const value = m.mode === "stacked" ? 0 : columnScale(m).base;
    m.groups.push({label: {text: categoryName(i)}, values: m.series.map(() => ({value}))});
  }
}
export function packColumns(m: Chart) {
  const next = structuredClone(m);
  delete next.barWidth;
  delete next.gap;
  for (const group of next.groups) delete group.at;
  return next;
}
export function addColumn(m: Chart, kind: "group" | "series") {
  const next = packColumns(m);
  increase(next, kind);
  if (next.groups.length * next.series.length > 4096) throw Error("막대는 4096개까지 추가할 수 있습니다.");
  return next;
}

function roundAway(v: number) {
  if (!v) return 0;
  const k = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);
  return compact(Math.sign(v) * Math.ceil(Math.abs(v) / k) * k);
}
/** Growing a sheet never clips data or leaves a value hidden inside the axis break. */
export function fitColumnDomain(m: Chart, shrink = false): Chart {
  const vals = columnValues(m)
    .flat()
    .flatMap((b) => [b.start, b.end]);
  const next = {...m},
    s = columnScale(m);
  const min = Math.min(...vals),
    max = Math.max(...vals);
  if (shrink || min < s.min) next.min = roundAway(min);
  if (shrink || max > s.max) next.max = roundAway(max);
  if (next.max <= (next.min ?? 0)) next.max = (next.min ?? 0) + 1;
  if (next.cut && (next.cut.low <= (next.min ?? 0) || next.cut.high >= next.max || vals.some(s.omitted)))
    delete next.cut;
  return next;
}
export function setColumnValue(m: Chart, i: number, j: number, value: number) {
  const groups = m.groups.slice();
  const values = groups[i].values.slice();
  values[j] = {...values[j], value};
  groups[i] = {...groups[i], values};
  return fitColumnDomain({...m, groups});
}
export function columnBreak(m: Chart) {
  const {min, max} = columnScale(m);
  const values = [
    min,
    max,
    ...columnValues(m)
      .flat()
      .flatMap((b) => [b.start, b.end]),
  ].sort((a, b) => a - b);
  let a = min,
    b = min;
  for (let i = 1; i < values.length; i++)
    if (values[i] - values[i - 1] > b - a) {
      a = values[i - 1];
      b = values[i];
    }
  const low = compact(a + (b - a) * 0.2),
    high = compact(b - (b - a) * 0.2);
  return {low, high, at: clamp((low - min) / (low - min + max - high), 0.18, 0.82)};
}
/** Convert an absolute ordinate to a single contribution. The opposite stack
 * never changes sign just because a shared boundary is dragged past it. */
export function columnInput(
  m: Chart,
  i: number,
  j: number,
  level: number,
  shift = false,
  free = false,
  l = columnLayout(m),
  relative = false,
) {
  const b = l.groups[i].bars[j];
  const raw = l.invert(level, b.end > l.base);
  const cut = m.cut;
  const [start, end] = !cut ? [l.min, l.max] : level <= l.split ? [l.min, cut.low] : [cut.high, l.max];
  const step = (end - start) / 100;
  // Apply the same displacement to all selected edges. Quantizing each
  // endpoint relative to the axis would distort their differences.
  const origin = relative && b.end >= start && b.end <= end ? b.end : start;
  let v = free ? Number(raw.toPrecision(7)) : compact(origin + Math.round((raw - origin) / step) * step);
  if (level <= 0 || level >= l.range) v = level <= 0 ? l.min : l.max;
  if (shift && !free) {
    const ticks = [{v: 0, at: l.min}, ...l.ticks.map(({v, t}) => ({v, at: t.at})), {v: l.range, at: l.max}];
    v = ticks.reduce((a, b) => (Math.abs(level - a.v) < Math.abs(level - b.v) ? a : b)).at;
  }
  if (l.omitted(v)) v = level > l.split ? m.cut!.high : m.cut!.low;
  if (m.mode !== "stacked") return clamp(v, l.min, l.max);
  const row = l.groups[i].bars;
  let pos = l.base,
    neg = l.base,
    up = l.max - l.base,
    down = l.min - l.base;
  for (const q of row) {
    if (q.j === j) continue;
    const n = q.cell.value;
    if (n >= 0) {
      up -= n;
      if (q.j < j) pos += n;
    } else {
      down -= n;
      if (q.j < j) neg += n;
    }
  }
  return compact(v >= l.base ? clamp(v - pos, 0, Math.max(0, up)) : clamp(v - neg, Math.min(0, down), 0));
}

export function resizeColumnPlot(m: Chart, w: number, h: number): Chart {
  const width = Math.max(16, w),
    height = Math.max(16, h);
  const scale = m.horizontal ? height / m.height : width / m.width;
  const q = {...m, width, height};
  if (m.barWidth != null) q.barWidth = compact(m.barWidth * scale);
  if (m.gap != null) q.gap = compact(m.gap * scale);
  if (m.legend)
    q.legend = {...m.legend, x: compact(m.legend.x * (width / m.width)), y: compact(m.legend.y * (height / m.height))};
  return q;
}
export function pickColumn(
  m: Chart,
  p: Point,
  j?: number,
  shift = false,
  free = false,
  locked?: {i: number; j: number},
) {
  const l = columnLayout(m);
  const {u, v} = l.project(p.x, p.y);
  if (!locked && (u < 0 || u > l.extent || v < 0 || v > l.range)) return;
  const b = locked
    ? l.groups[locked.i].bars[locked.j]
    : l.bars
        .filter((b) => j === undefined || b.j === j)
        .reduce((prev, b) => (Math.abs(prev.along - u) <= Math.abs(b.along - u) ? prev : b));
  const value = columnInput(m, b.i, b.j, v, shift, free, l);
  const q = setColumnValue(m, b.i, b.j, value);
  return {i: b.i, j: b.j, value, mark: q, bar: columnLayout(q).groups[b.i].bars[b.j]};
}

function cellNumber(text: string, row: number, col: number) {
  const t = text
    .trim()
    .replaceAll("−", "-")
    .replace(/^(\+|-)?(\d{1,3}(?:,\d{3})+)(\.\d+)?$/, (s) => s.replaceAll(",", ""));
  if (!t) return 0;
  const n = Number(t);
  if (!Number.isFinite(n)) throw Error(address(row, col) + "에는 숫자를 입력하세요.");
  return n;
}
function capacity(n: number, s: number) {
  if (n < 1 || s < 1 || n * s > 4096) throw Error("하나 이상의 범주와 계열이 필요합니다. 최대 4096개까지 입력하세요.");
}
export function columnSheet(m: Chart, path: Path): Sheet {
  const write = (q: Chart) => [[path, fitColumnDomain(q)]] as ReturnType<Sheet["write"]>;
  return {
    headers: ["범주", ...m.series.map((s) => s.label?.text || s.id)],
    rows: m.groups.map((row) => [{value: row.label?.text ?? ""}, ...row.values.map((c) => ({value: c.value}))]),
    append: () => write(addColumn(m, "group")),
    removeRow: (i) => write(removeColumnPart(m, "group:" + i)),
    resizeColumns: (j) =>
      write(j == null ? addColumn(m, "series") : j > 0 ? removeColumnPart(m, "series:" + (j - 1)) : m),
    write: ({row, col}, matrix) => {
      const n = Math.max(m.groups.length, row + matrix.length),
        s = Math.max(m.series.length, col + Math.max(0, ...matrix.map((r) => r.length)) - 1);
      capacity(n, s);
      const next = n > m.groups.length || s > m.series.length ? packColumns(m) : structuredClone(m);
      while (next.series.length < s) increase(next, "series");
      while (next.groups.length < n) increase(next, "group");
      matrix.forEach((r, di) =>
        r.forEach((text, dj) => {
          const i = row + di,
            j = col + dj - 1;
          const g = next.groups[i];
          if (j < 0) g.label = {...g.label, text};
          else g.values[j].value = cellNumber(text, i, j + 1);
        }),
      );
      return write(next);
    },
  };
}
/** Header detection requires non-numeric series names. Numeric-only input
 * uses the existing category names, so no first column can silently vanish. */
export function readColumnTable(m: Chart, raw: string) {
  const rows = parseClipboard(raw).filter((r) => r.some((c) => c.trim()));
  if (!rows.length) throw Error("범주 이름과 막대 값을 붙여 넣으세요.");
  const cols = rows[0].length;
  if (rows.some((r) => r.length !== cols)) throw Error("모든 행의 열 수를 맞추세요.");
  const numeric = (s: string) => {
    try {
      cellNumber(s, 0, 0);
      return true;
    } catch {
      return false;
    }
  };
  const header = rows.length > 1 && cols > 1 && rows[0].slice(1).every((t) => t.trim() && !numeric(t));
  const names = header ? rows.shift() : undefined;
  const category = !!names || rows.some((r) => !numeric(r[0]));
  const series = cols - (category ? 1 : 0);
  capacity(rows.length, series);
  const next = packColumns(m);
  while (next.series.length < series) increase(next, "series");
  while (next.groups.length < rows.length) increase(next, "group");
  next.series.length = series;
  next.groups.length = rows.length;
  if (names) next.series.forEach((s, i) => (s.label = {...s.label, text: names[i + 1]}));
  next.groups.forEach((g, i) => {
    g.values.length = series;
    if (category) g.label = {...g.label, text: rows[i][0]};
    g.values.forEach((cell, j) => {
      const c = j + (category ? 1 : 0);
      cell.value = cellNumber(rows[i][c], i + Number(header), c);
    });
  });
  return fitColumnDomain(next);
}

export function arrangeColumns(m: Chart, mode: "grouped" | "stacked", horizontal = !!m.horizontal) {
  const next = packColumns({...m, mode, horizontal});
  return fitColumnDomain(next);
}
export function showColumnLegend(m: Chart) {
  const fs = m.fontSize ?? 18;
  return {...m, legend: {x: m.width + fs * 0.75, y: -m.height}};
}
