import { t as tr } from "../i18n/index.js";
import {clamp, compact} from "./axis-break.js";
import {niceStep} from "./numeric-axis.js";
import {readSeriesTable, readChartNumber} from "./chart-cells.js";
import type {RadarChartMark as Chart, RadarSeries} from "./radar-types.js";
import type {Path} from "../workspace/figure-path.js";
import type {Sheet} from "../workspace/sheet.js";

function limit(n: number, k: number) {
  if (n < 3 || n > 24) throw Error(tr('축은 3~24개를 유지하세요. 첫 열에는 축 이름을 넣습니다.'));
  if (k < 1 || k > 64) throw Error(tr('계열은 1~64개를 넣으세요.'));
}
export function fitRadar(m: Chart, fit = false) {
  const values = m.series.flatMap((t) => t.values.filter((n): n is number => n !== null));
  const a = m.axis,
    lo = a.min ?? 0,
    hi = a.max;
  if (!values.length || (!fit && values.every((v) => lo <= v && v <= hi))) return m;
  const low = Math.min(...values, fit ? 0 : lo),
    high = Math.max(...values, fit ? 0 : hi);
  const step = niceStep(high - low || 1);
  const min = compact(Math.floor(low / step + 1e-10) * step);
  const max = compact(Math.max(min + step, Math.ceil(high / step - 1e-10) * step));
  const {tickOffsets, ...chart} = m;
  const {labels, ...axis} = a;
  return {...chart, axis: {...axis, min, max, step: compact(step)}};
}
export function setRadarValue(m: Chart, j: number, i: number, value: number | null): Chart {
  const series = m.series.slice(),
    values = series[j].values.slice();
  values[i] = value;
  series[j] = {...series[j], values};
  return fitRadar({...m, series});
}
export function radarSeries(m: Chart): RadarSeries {
  const names = new Set(m.series.map((s) => s.name));
  let j = m.series.length + 1;
  while (names.has("계열 " + j)) j++;
  return {name: "계열 " + j, values: m.spokes.map(() => null)};
}
export function addRadarSeries(m: Chart): Chart {
  if (m.series.length >= 64) return m;
  return {...m, series: [...m.series, radarSeries(m)]};
}
/** Re-index axes, values, the numbered spoke and each attached edge atomically. */
function byOrder(m: Chart, order: number[]): Chart {
  const n = order.length;
  limit(n, m.series.length);
  const number = (old: number) => (order.includes(old) ? order.indexOf(old) : clamp(old, 0, n - 1));
  const spokes = order.map((i, j) => m.spokes[i] ?? {text: "항목 " + (j + 1)});
  const series = m.series.map((s) => {
    const next = {...s, values: order.map((i) => s.values[i] ?? null)};
    if (s.edge !== undefined || s.label) next.edge = number(s.edge ?? 0);
    return next;
  });
  return {...m, spokes, series, numberSpoke: number(m.numberSpoke ?? 0)};
}
export function resizeSpokes(m: Chart, n: number): Chart {
  if (!Number.isInteger(n) || n < 3 || n > 24 || m.spokes.length === n) return m;
  return byOrder(
    m,
    Array.from({length: n}, (_, i) => i),
  );
}
export function moveSpoke(m: Chart, i: number, delta: number): Chart {
  const order = m.spokes.map((_, k) => k);
  const other = (i + delta + order.length) % order.length;
  order.splice(other, 0, ...order.splice(i, 1));
  return byOrder(m, order);
}
export function eraseSpoke(m: Chart, i: number) {
  if (m.spokes.length <= 3 || !m.spokes[i]) return m;
  return byOrder(
    m,
    m.spokes.map((_, k) => k).filter((k) => k !== i),
  );
}
export function radarSheet(m: Chart, path: Path): Sheet {
  const write = (next: Chart) => [[path, fitRadar(next)]] as ReturnType<Sheet["write"]>;
  return {
    headers: [tr("축"), ...m.series.map((s) => s.name)],
    rows: m.spokes.map((q, i) => [{value: q.text}, ...m.series.map((s) => ({value: s.values[i]}))]),
    append: () => (m.spokes.length === 24 ? [] : write(resizeSpokes(m, m.spokes.length + 1))),
    removeRow: (i) => (m.spokes.length <= 3 ? [] : write(eraseSpoke(m, i))),
    resizeColumns: (j) =>
      j === undefined
        ? write(addRadarSeries(m))
        : j > 0 && m.series.length > 1
          ? write({...m, series: m.series.filter((_, k) => k !== j - 1)})
          : [],
    write({col, row}, data) {
      const n = Math.max(m.spokes.length, row + data.length),
        count = Math.max(m.series.length, ...data.map((v) => v.length + col - 1));
      limit(n, count);
      if (col < 0 || row < 0) throw Error(tr('표 안의 셀에서 붙여넣으세요.'));
      let next = structuredClone(resizeSpokes(m, n));
      while (next.series.length < count) next = addRadarSeries(next);
      data.forEach((line, y) =>
        line.forEach((v, x) => {
          const i = row + y,
            j = col + x - 1;
          if (j < 0) next.spokes[i].text = v;
          else next.series[j].values[i] = readChartNumber(v, i, j + 1);
        }),
      );
      return write(next);
    },
  };
}
export function readRadarTable(m: Chart, raw: string, transpose = false): Chart {
  const {categories, data} = readSeriesTable(m.series, raw, limit, transpose);
  const next = resizeSpokes(m, categories.length);
  const series = data.map(({name, old, values}) => ({
    ...old,
    name,
    values,
    ...(old?.edge !== undefined ? {edge: Math.min(categories.length - 1, old.edge)} : {}),
  }));
  const spokes = categories.map((text, i) => ({...next.spokes[i], text}));
  return fitRadar({...next, series, spokes});
}
