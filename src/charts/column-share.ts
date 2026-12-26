import { t } from "../i18n/index.js";
import {printLabelWidth} from "../print/typography.js";
import {compact, clamp} from "./axis-break.js";
import type {ColumnChartMark as Chart, ColumnValue} from "./column-types.js";

export function rowTotal(values: ColumnValue[]) {
  let total = 0;
  for (const c of values) {
    if (!Number.isFinite(c.value) || c.value < 0) throw RangeError(t('100% 누적 막대에는 0 이상의 값을 입력하세요.'));
    total += c.value;
  }
  if (!Number.isFinite(total)) throw RangeError(t('한 행의 합계가 너무 큽니다.'));
  return total;
}
export const percentage = (value: number, total: number) => (total ? compact((value / total) * 100) : 0);
export const displayShare = (percent: number) => String(Math.round(percent * 10) / 10) + "%";

/** A zero-width series occupies a spreadsheet cell, but not a separate
 * handle on paper. Drag every coincident boundary so empty cells stay empty.
 * The last visible bar moves its leading edge. */
export function shareEdges(values: ColumnValue[]) {
  const shown = values.flatMap((c, j) => (c.value > 0 ? [j] : []));
  const result = new Map<number, {left: number; right: number; indices: number[]}>();
  if (values.length < 2) return result;
  if (!shown.length) shown.push(0);
  if (shown.length === 1) {
    if (shown[0] === values.length - 1) shown.unshift(shown[0] - 1);
    else shown.push(shown[0] + 1);
  }
  for (let k = 1; k < shown.length; k++) {
    const left = shown[k - 1],
      right = shown[k];
    const match = {left, right, indices: Array.from({length: right - left}, (_, index) => left + index)};
    result.set(left, match);
    if (k === shown.length - 1) result.set(right, match);
  }
  return result;
}

/** Move a contiguous set of boundaries together, preserving every interior
 * contribution. Dragging the final section acts on its starting boundary. */
export function shiftShares(values: ColumnValue[], indices: number[], delta: number) {
  const n = values.length;
  if (n < 2 || !indices.length || !delta) return values;
  const edges = [...new Set(indices.map((j) => Math.min(n - 2, j)))].sort((a, b) => a - b);
  const total = rowTotal(values);
  const next = values.slice();
  for (let pos = 0; pos < edges.length; pos++) {
    const a = edges[pos];
    while (edges[pos + 1] === edges[pos] + 1) pos++;
    const b = edges[pos] + 1;
    const pair = compact(values[a].value + values[b].value);
    if (!pair || !total) continue;
    const left = clamp(compact(values[a].value + (delta / 100) * total), 0, pair);
    next[a] = {...values[a], value: left};
    next[b] = {...values[b], value: compact(pair - left)};
  }
  return next;
}

/** An explicitly typed percentage can span several neighbouring segments.
 * Preserve their relative weights and the row total. Data-sheet edits, in
 * contrast, always change the source amount directly. */
export function setPercent(m: Chart, i: number, j: number, percent: number): Chart {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw Error(t('비율은 0에서 100 사이로 입력하세요.'));
  const groups = m.groups.slice(),
    group = groups[i],
    row = group.values;
  if (row.length === 1 && percent !== 100) throw Error(t('비율을 나누려면 계열을 하나 더 추가하세요.'));
  const total = rowTotal(row) || 100;
  const rest = row.reduce((sum, c, k) => (k === j ? sum : sum + c.value), 0);
  const chosen = total * (percent / 100);
  const values = row.map((cell, k) => {
    const value = k === j ? chosen : compact((total - chosen) * (rest ? cell.value / rest : 1 / (row.length - 1)));
    return {...cell, value};
  });
  groups[i] = {...group, values};
  const next = {...m, groups};
  if (m.cut) {
    let sum = 0;
    for (const {value} of values) {
      sum += value;
      const edge = percentage(sum, total);
      if (m.cut.low < edge && edge < m.cut.high) delete next.cut;
    }
  }
  return next;
}

/** Pack generated percentages in reading order in the space above a row
 * (to the right of a column). A hand-placed text label always wins. */
export function liftShares(
  bars: {
    cell: ColumnValue;
    low: number;
    high: number;
    label: {show: boolean; value: string; size: number; offset: {x: number; y: number}};
  }[],
  horizontal: boolean,
  width: number,
  range: number,
) {
  const narrow = bars.flatMap(({cell, low, high, label}) => {
    if (!label.show || cell.label) return [];
    const w = printLabelWidth(label.value, label.size),
      h = label.size * 1.14;
    const span = horizontal ? w : h;
    if (high - low >= span + label.size * 0.18) return [];
    const center = (low + high) / 2,
      half = (span + label.size * 0.36) / 2;
    return [{label, center, half, at: center, cross: horizontal ? h : w}];
  });
  if (!narrow.length) return;
  let end = 0,
    side = 0;
  for (const item of narrow) {
    item.at = Math.max(item.center, end + item.half);
    end = item.at + item.half;
    side = Math.max(side, item.cross / 2 + item.label.size * 0.27);
  }
  end = range;
  for (let i = narrow.length - 1; i >= 0; --i) {
    const item = narrow[i];
    item.at = Math.min(item.at, end - item.half);
    end = item.at - item.half;
    const along = item.at - item.center,
      across = width / 2 + side;
    item.label.offset = horizontal ? {x: along, y: -across} : {x: across, y: -along};
  }
}

export function makeShareColumn(x: number, y: number, k = 1): Chart {
  const names = ["(가)", "(나)", "(다)"];
  return {
    type: "columnChart",
    x: x - 173 * k,
    y: y + 111 * k,
    width: 360 * k,
    height: 239 * k,
    barWidth: 39 * k,
    strokeWidth: k,
    fontSize: 18 * k,
    valueSize: 16 * k,
    max: 100,
    mode: "percent",
    horizontal: true,
    frame: "value",
    arrow: false,
    showValues: true,
    divisions: 5,
    valueTitle: {text: "(%)", dx: 40 * k, dy: 15 * k},
    series: ["A", "B", "C", "기타"].map((text, i) => ({
      id: "S" + (i + 1),
      label: {text},
      fill: ["#ededed", "#b2b2b2", "#d4d4d4", "#ffffff"][i],
    })),
    groups: [
      [47, 17, 10, 26],
      [33, 23, 19, 25],
      [12, 34, 22, 32],
    ].map((row, i) => ({label: {text: names[i]}, values: row.map((value) => ({value}))})),
  };
}
