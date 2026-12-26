import { t } from "../i18n/index.js";
import type {ComboChartMark as Chart} from "./combo-types.js";
import {printLabelWidth} from "../print/typography.js";

export interface CategoryAxis {
  /** Use actual distances when all category names are monotone numbers. */
  spacing?: "even" | "numeric";
  /** Show the first, every nth and the last item, without dropping observations. */
  every?: number;
  /** Place the category labels, title and ticks on a visible zero reference. */
  onZero?: boolean;
  grid?: "center" | "between";
  gridWidth?: number;
  gridDash?: number[];
  groups?: {span: number; spread?: number; labels: string[]; fontSize?: number; gap?: number; divider?: boolean};
}

export function categoryNumbers(names: string[]) {
  const values: number[] = [];
  let unit = "";
  for (const name of names) {
    const match = /^([+−-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([년월일]?)$/.exec(name.trim());
    if (!match || (values.length && unit !== match[2])) return;
    const v = Number(match[1].replace("−", "-"));
    const i = values.length;
    if (!Number.isFinite(v) || (i && values[i - 1] === v)) return;
    const ascending = v > values[i - 1];
    if (i > 1 && ascending !== values[1] > values[0]) return;
    unit = match[2];
    values.push(v);
  }
  if (values.length < 2 || !Number.isFinite(values.at(-1)! - values[0])) return;
  return {values, unit};
}
export function nextCategory(m: Chart) {
  const numbers = m.categoryAxis?.spacing === "numeric" && categoryNumbers(m.categories);
  const n = m.categories.length;
  if (!numbers) return String(n + 1);
  const {values, unit} = numbers;
  const delta = values[n - 1] - values[n - 2];
  return Number((values[n - 1] + delta).toPrecision(12)) + unit;
}

/** Keep the examiner's group names when replacing rows or changing the group size. */
export function groupCategories(m: Chart, span: number): Chart {
  const axis = m.categoryAxis ?? {};
  const old = axis.groups;
  const n = Math.ceil(m.categories.length / Math.max(1, span));
  const labels = Array.from({length: n}, (_, i) => old?.labels[i] ?? "묶음 " + (i + 1));
  return {...m, categoryAxis: {...axis, groups: {...old, span, labels}}};
}

/** Keep a label in its own category. A single negative bar usually only
 * needs a small horizontal adjustment. When a whole slot is occupied,
 * leave the label centred and print a narrow white halo behind the type. */
export function placeCategoryText(
  center: number,
  left: number,
  right: number,
  lines: string[],
  size: number,
  obstacles: {left: number; right: number}[],
) {
  const standard = {labelX: center, haloWidth: 0};
  if (!obstacles.length) return standard;
  const half = lines.reduce((a, line) => Math.max(a, printLabelWidth(line, size) / 2), 0) + size * 0.095;
  const blocked = obstacles.filter((q) => q.right > left && q.left < right).sort((a, b) => a.left - b.left);
  if (!blocked.some((q) => q.left < center + half && q.right > center - half)) return standard;
  let best = Infinity;
  let edge = left;
  function assess(end: number) {
    if (end - edge < 2 * half) return;
    const x = Math.max(edge + half, Math.min(center, end - half));
    if (Math.abs(x - center) < Math.abs(best - center)) best = x;
  }
  for (const q of blocked) {
    assess(q.left);
    edge = Math.max(edge, q.right);
  }
  assess(right);
  return Number.isFinite(best) ? {labelX: best, haloWidth: 0} : {labelX: center, haloWidth: size * 0.14};
}

export function categoryLayout(m: Chart) {
  const {width, categories: names, categoryAxis: axis, inset = 0.5, fontSize: fs = 17} = m;
  const n = names.length;
  const numeric = axis?.spacing === "numeric" ? categoryNumbers(names) : undefined;
  const values = numeric?.values;
  const span = values ? values[n - 1] - values[0] : n - 1;
  const unit = width / (n === 1 ? 1 : n - 1 + inset * 2);
  const start = unit * inset;
  const xs = names.map((_, i) =>
    n === 1 ? width / 2 : values ? start + unit * (n - 1) * ((values[i] - values[0]) / span) : unit * (i + inset),
  );
  const group = axis?.groups;
  if (group && (!Number.isInteger(group.span) || group.span < 1))
    throw Error(t('한 묶음에 들어갈 범주 수를 1 이상의 정수로 입력하세요.'));
  const spread = group?.spread ?? 1;
  if (!values && group && spread !== 1) {
    for (let i = 0; i < n; i += group.span) {
      const end = Math.min(i + group.span, n);
      const middle = (xs[i] + xs[end - 1]) / 2;
      for (let j = i; j < end; j++) xs[j] = middle + (xs[j] - middle) * spread;
    }
  }
  const center = (i: number) => xs[i];
  const between = (i: number) => (xs[i] + xs[i + 1]) * 0.5;
  let step = unit;
  if (values || spread !== 1) for (let i = 1; i < n; i++) step = Math.min(step, xs[i] - xs[i - 1]);
  const nearest = (x: number) => {
    let lo = 0,
      hi = n - 1;
    while (lo < hi) {
      const i = (lo + hi) >>> 1;
      if (x < between(i)) hi = i;
      else lo = i + 1;
    }
    return lo;
  };
  const size = m.categorySize ?? fs;
  const every = axis?.every ?? 1;
  const right = n - 1;
  const half = (i: number) =>
    Math.max(printLabelWidth(names[i], size), values ? size * 0.5 * names[i].length : 0) * 0.5;
  let previous = 0;
  const show = names.map((_, i) => {
    if (i === 0 || i === right || every === 1) return true;
    if (i % every) return false;
    const gap = half(i) + size * 0.18;
    if (xs[i] - xs[previous] < half(previous) + gap || xs[right] - xs[i] < half(right) + gap) return false;
    previous = i;
    return true;
  });
  const grid: number[] = [];
  if (axis?.grid)
    for (const [i, x] of xs.entries()) {
      if (axis.grid === "center" && show[i] && x > 0.001 && x < width - 0.001) grid.push(x);
      if (axis.grid === "between" && (i + 1) % every === 0 && i < right) grid.push(between(i));
    }
  const groupSize = group?.fontSize ?? size,
    groupGap = group?.gap ?? fs * 0.45;
  const headers = group
    ? Array.from({length: Math.ceil(n / group.span)}, (_, i) => {
        const a = i * group.span,
          b = Math.min(n - 1, a + group.span - 1);
        const left = a === 0 ? 0 : between(a - 1),
          end = b === right ? width : between(b);
        return {
          i,
          x: (left + end) / 2,
          y: -m.height - groupGap - groupSize / 2,
          left,
          right: end,
          text: group.labels[i] ?? "",
        };
      })
    : [];
  return {center, between, nearest, step, show, grid, numeric, headers, groupGap, groupSize};
}
