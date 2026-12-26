import { t as tr } from "../i18n/index.js";
import {groupCategories, nextCategory} from "./category-axis.js";
import {keepComboBreak} from "./combo-break.js";
import {niceStep} from "./numeric-axis.js";
import {readChartNumber as read, readSeriesTable} from "./chart-cells.js";
import {type Sheet} from "../workspace/sheet.js";
import type {Path} from "../workspace/figure-path.js";
import {compact, clamp} from "./axis-break.js";
import {comboLayout, symmetricAxis, type ComboSample} from "./combo-geometry.js";
import type {ComboAxis, ComboChartMark as Chart, ComboKind, ComboSide} from "./combo-types.js";
export {makeCombo} from "./combo-presets.js";

export function comboPart(m: Chart, key: string) {
  const [kind, a, b] = key.split(":"),
    j = +a,
    i = +b;
  if (
    (kind === "cut" && m.cut) ||
    kind === "chart" ||
    kind === "categories" ||
    kind === "left" ||
    (kind === "right" && m.right) ||
    (kind === "legend" && m.legend)
  )
    return {kind, i: 0, j: 0} as const;
  if (kind === "group" && a !== "" && m.categories[j] !== undefined) return {kind, i: j, j: 0} as const;
  if (kind === "series" && m.series[j]) return {kind, j, i: 0} as const;
  if (kind === "value" && m.series[j] && m.categories[i] !== undefined) return {kind, j, i} as const;
}
export function removeComboPart(m: Chart, key: string): Chart {
  const ref = comboPart(m, key);
  if (!ref) return m;
  const {kind, i, j} = ref;
  const next = structuredClone(m);
  if (kind === "value") next.series[j].values[i] = null;
  else if (kind === "group" && m.categories.length > 1) {
    next.categories.splice(i, 1);
    for (const s of next.series) {
      s.values.splice(i, 1);
      if (s.labelAt !== undefined)
        s.labelAt = Math.min(s.values.length - 1, s.labelAt > i ? Math.max(i, s.labelAt - 1) : s.labelAt);
    }
  } else if (kind === "series" && m.series.length > 1) {
    next.series.splice(j, 1);
    for (const s of next.series) {
      if (s.alignBar === j) delete s.alignBar;
      else if (s.alignBar !== undefined && s.alignBar > j) s.alignBar--;
    }
  } else if (kind === "categories") delete next.categoryAxis;
  else if (kind === "legend") delete next.legend;
  else if (kind === "cut") delete next.cut;
  else return m;
  const groups = next.categoryAxis?.groups;
  return keepComboBreak(groups && kind === "group" ? groupCategories(next, groups.span) : next);
}

function domain(m: Chart, side: ComboSide, fit: boolean): ComboAxis | undefined {
  const original = m[side];
  let low = Infinity,
    high = -Infinity;
  const acc = m.categories.map(() => ({up: 0, down: 0}));
  for (const series of m.series)
    if ((series.axis ?? "left") === side) {
      for (const [i, v] of series.values.entries()) {
        if (v === null) continue;
        const end = m.stacked && series.kind === "bar" ? (acc[i][v >= 0 ? "up" : "down"] += v) : v;
        low = Math.min(low, end);
        high = Math.max(high, end);
      }
    }
  if (!Number.isFinite(low)) return original;
  if (m.stacked && m.series.some((s) => s.kind === "bar" && (s.axis ?? "left") === side)) {
    low = Math.min(0, low);
    high = Math.max(0, high);
  }
  const min = original?.min ?? 0;
  if (!fit && original && low >= min && high <= original.max) return original;
  const a = fit ? Math.min(0, low) : Math.min(min, low);
  const b = fit ? Math.max(0, high) : Math.max(original?.max ?? 0, high);
  const step = b === a ? 1 : niceStep(b - a);
  const maximum = b !== a ? compact(Math.ceil(b / step - 1e-9) * step) : a + 5;
  return {...original, min: compact(Math.floor(a / step + 1e-9) * step), max: maximum, step: compact(step)};
}

export function centerCombo(m: Chart): Chart {
  const next: Chart = {...m, zeroLine: "center", left: symmetricAxis(m.left)};
  if (m.right) next.right = symmetricAxis(m.right);
  delete next.cut;
  return next;
}
export function fitCombo(m: Chart, fit = false): Chart {
  const groups = m.categoryAxis?.groups;
  if (groups && groups.labels.length !== Math.ceil(m.categories.length / groups.span))
    m = groupCategories(m, groups.span);
  const next = {...m, left: domain(m, "left", fit) ?? m.left};
  const right = domain(m, "right", fit);
  if (right) next.right = right;
  return keepComboBreak(next.zeroLine === "center" && !next.cut ? centerCombo(next) : next);
}
export function addComboSeries(m: Chart, kind: ComboKind = "line", side: ComboSide = "left"): Chart {
  const names = new Set(m.series.map((s) => s.name));
  let j = m.series.length + 1;
  while (names.has("계열 " + j)) j++;
  const next = structuredClone(m);
  if (side === "right" && !next.right) next.right = {max: 100, step: 20};
  next.series.push({name: "계열 " + j, axis: side, kind, values: Array(m.categories.length).fill(null)});
  return keepComboBreak(next);
}

export function updateComboSeries(m: Chart, j: number, patch: Partial<Chart["series"][number]>): Chart {
  const series = m.series.slice();
  const next = {...m, series};
  const row = {...series[j], ...patch};
  series[j] = row;
  if (row.kind === "bar") delete row.alignBar;
  if (patch.kind && row.kind !== "bar" && m.series[j].kind === "bar") {
    series.forEach((s, k) => {
      if (s.alignBar === j) {
        series[k] = {...s};
        delete series[k].alignBar;
      }
    });
  }
  if (patch.kind === "line" && row.strokeWidth === 0) delete row.strokeWidth;
  if (patch.kind === "point" && row.radius === 0) delete row.radius;
  if (patch.axis === "right" && !m.right) {
    next.right = {...m.left};
    delete next.right.title;
    delete next.right.labels;
  }
  return fitCombo(next);
}

export function resizeCombo(m: Chart, width: number, height: number) {
  const u = width / m.width,
    v = height / m.height;
  const q = {...m, width, height};
  if (m.barWidth) q.barWidth = compact(m.barWidth * u);
  if (m.barGap) q.barGap = compact(m.barGap * u);
  if (m.legend) q.legend = {...m.legend, x: compact(m.legend.x * u), y: compact(m.legend.y * v)};
  return q;
}

export function setComboValue(m: Chart, j: number, i: number, value: number | null) {
  const next = structuredClone(m);
  next.series[j].values[i] = value;
  return fitCombo(next);
}

/** A divider in a stacked column transfers the difference to its neighbour.
 * No other category or axis changes during a drag. */
export function moveComboValue(
  m: Chart,
  layout: ReturnType<typeof comboLayout>,
  q: ComboSample,
  py: number,
  shift = false,
  free = false,
): Chart {
  const {i, j} = q;
  const {s, scale, side} = layout.traces[j];
  const upper =
    !!scale.cut && (py < -scale.cut.at * m.height || (py === -scale.cut.at * m.height && q.end >= scale.cut.high));
  let pos = scale.invert(py, upper);
  const interval = shift ? scale.interval : scale.interval / 10;
  if (!free) pos = compact(scale.min + Math.round((pos - scale.min) / interval) * interval);
  if (scale.cut) pos = upper ? Math.max(pos, scale.cut.high) : Math.min(pos, scale.cut.low);
  const next = structuredClone(m);
  const stacked = m.stacked && s.kind === "bar";
  if (!stacked) next.series[j].values[i] = clamp(pos, scale.min, scale.max);
  else {
    // A zero segment has no direction yet. Use the pointer to place it
    // against the preceding total on the correct side of the zero line.
    const up = q.value === 0 ? pos >= 0 : q.value > 0;
    const start =
      q.value !== 0 || up
        ? q.start
        : layout.traces
            .slice(0, j)
            .reduce(
              (sum, t) => sum + (t.side === side && t.s.kind === "bar" ? Math.min(t.samples[i]?.value ?? 0, 0) : 0),
              0,
            );
    const other = layout.traces
      .slice(j + 1)
      .find((t) => t.side === side && t.s.kind === "bar" && t.samples[i] && t.samples[i]!.value >= 0 === up)?.samples[
      i
    ];
    const end = clamp(pos, up ? start : (other?.end ?? scale.min), up ? (other?.end ?? scale.max) : start);
    next.series[j].values[i] = compact(end - start);
    if (other) next.series[other.j].values[i] = compact(other.end - end);
  }
  return next;
}

function limit(n: number, s: number) {
  if (n < 1 || s < 1 || n * s > 8192) throw Error(tr('복합 그래프는 한 계열 이상, 총 8,192칸 이내로 입력하세요.'));
}

export function comboSheet(m: Chart, path: Path): Sheet {
  const write = (q: Chart) => [[path, fitCombo(q)]] as ReturnType<Sheet["write"]>;
  const sheet: Sheet = {
    headers: ["범주", ...m.series.map((s) => s.name)],
    rows: m.categories.map((v, i) => [{value: v}, ...m.series.map((s) => ({value: s.values[i]}))]),
    append: () => sheet.write({row: m.categories.length, col: 0}, [[nextCategory(m)]]),
    removeRow: (i) => write(removeComboPart(m, "group:" + i)),
    resizeColumns: (j) =>
      write(j === undefined ? addComboSeries(m) : j > 0 ? removeComboPart(m, "series:" + (j - 1)) : m),
    write: ({row, col}, values) => {
      const n = Math.max(m.categories.length, row + values.length);
      const count = Math.max(m.series.length, col + Math.max(0, ...values.map((v) => v.length)) - 1);
      limit(n, count);
      const next = structuredClone(m);
      while (next.categories.length < n) {
        next.categories.push(col === 0 ? String(next.categories.length + 1) : nextCategory(next));
        for (const s of next.series) s.values.push(null);
      }
      while (next.series.length < count)
        next.series.push({name: "계열 " + (next.series.length + 1), kind: "line", values: Array(n).fill(null)});
      for (const [dr, line] of values.entries())
        for (const [dc, item] of line.entries()) {
          const j = col + dc - 1,
            i = row + dr;
          if (j === -1) next.categories[i] = item;
          else next.series[j].values[i] = read(item, i, j + 1);
        }
      return write(next);
    },
  };
  return sheet;
}

export function readComboTable(m: Chart, raw: string, transpose = false) {
  const {categories, data} = readSeriesTable(m.series, raw, limit, transpose);
  const series = data.map(({old, name, values}) => ({
    ...old,
    kind: old?.kind ?? "line",
    name,
    values,
    ...(old?.label?.text && old.label.text === old.name && {label: {...old.label, text: name}}),
  }));
  const columns = new Map(data.map(({old}, j) => [old, j]));
  for (const s of series) {
    if (s.alignBar !== undefined) {
      const target = columns.get(m.series[s.alignBar]);
      if (target !== undefined && series[target].kind === "bar") s.alignBar = target;
      else delete s.alignBar;
    }
    if (s.labelAt !== undefined) s.labelAt = Math.min(s.labelAt, categories.length - 1);
  }
  const next = {...m, categories, series};
  if (next.categories.length !== m.categories.length) {
    delete next.barWidth;
    delete next.barGap;
  }
  return fitCombo(next);
}
