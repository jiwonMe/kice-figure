import { t } from "../../i18n/index.js";
import {placeKey, placeStationCharts} from "../station-layout.js";
import {windKey} from "./geometry.js";
import {pinIndex, mapItems} from "../map-labels.js";
import type {MapObject} from "../map-places.js";
import {compass, windCaption, type WindStyle, type WindRose} from "./model.js";

export const windIds = (m: MapObject) => m.pins?.flatMap((p, i) => (p.windRose ? ["pin:" + i] : [])) ?? [];
const round = (n: number) => +n.toFixed(6);
export const windTotal = (p: WindRose) => round(p.values.reduce((a, b) => a + b, 0));
export function withWind(m: MapObject, ids: string[], on: boolean, points = mapItems(m, [])): MapObject {
  const selected = new Set(ids.map(pinIndex));
  const pins = m.pins?.map((p, i) => {
    if (!selected.has(i) || !!p.windRose === on) return p;
    if (!on) {
      const copy = {...p};
      delete copy.windRose;
      return copy;
    }

    return {
      ...p,
      windRose: {values: [11, 7, 3, 3, 2, 2, 4, 5, 6, 7, 5, 3, 5, 7, 9, 15]},
    };
  });
  if (!pins?.some((p) => p.windRose)) return {...m, pins, windStyle: undefined};
  const next = {...m, pins, windStyle: m.windStyle ?? {radius: round(Math.min(m.width, m.height) * 0.089)}};
  if (!on) return next;
  const targets = ids.filter((id) => {
    const pin = m.pins?.[pinIndex(id)];
    return pin && !pin.windRose && (pin.label || pin.pie || pin.card || pin.placeLabel || pin.readout || pin.area);
  });
  return arrangeWind(next, targets, points);
}
export function arrangeWind(m: MapObject, ids: string[], points = mapItems(m, [])) {
  if (!ids.length || !m.windStyle) return m;
  const places = placeStationCharts(m, points, ids, "wind");
  return changeWind(m, ids, (p, i) => ({...p, ...places.get(i)}));
}
export function styleWind(m: MapObject, change: Partial<WindStyle>): MapObject {
  if (!m.windStyle) return m;
  return {...m, windStyle: {...m.windStyle, ...change}};
}
export function toggleWindKey(m: MapObject, visible: boolean, points = mapItems(m, [])) {
  const s = m.windStyle;
  if (!s) return m;
  const r = Math.min(s.radius, Math.min(m.width, m.height) * 0.069);
  if (!visible) return styleWind(m, {legend: undefined});
  if (s.legend) return m;
  const legend = {x: 0, y: 0, radius: round(r), label: windCaption};
  const {box, fs} = windKey({...s, legend})!;
  return styleWind(m, {legend: {...legend, ...placeKey(m, points, box, fs)}});
}
export function changeWind(m: MapObject, ids: string[], fn: (p: WindRose, index: number) => WindRose) {
  const users = new Set(ids.map(pinIndex));
  return {...m, pins: m.pins?.map((p, i) => (p.windRose && users.has(i) ? {...p, windRose: fn(p.windRose, i)} : p))};
}
export function directionsOf(p: WindRose, n: 8 | 16): WindRose {
  if (p.values.length === n) return p;
  const a = p.values;
  // A new compass sector has no observations. To coarsen, split each
  // intermediate direction evenly between the two neighbouring bearings.
  return {
    ...p,
    values:
      n === 16
        ? a.flatMap((v) => [v, 0])
        : a.filter((_, i) => !(i % 2)).map((v, i) => v + (a[(2 * i + 15) % 16] + a[2 * i + 1]) / 2),
  };
}
export function setWindValue(p: WindRose, i: number, v: number, keepTotal = false): WindRose {
  if (!Number.isInteger(i) || p.values[i] == null || !Number.isFinite(v)) return p;
  const all = windTotal(p),
    lock = keepTotal && all <= 100;
  const value = round(Math.min(lock ? all : 100, Math.max(0, v)));
  if (p.values[i] === value) return p;
  if (!lock) return {...p, values: p.values.with(i, value)};
  const remaining = all - p.values[i];
  let weight = 0,
    used = 0;
  const values = p.values.map((n, j) => {
    if (i === j) return value;
    weight += remaining > 1e-7 ? n / remaining : 1 / (p.values.length - 1);
    const total = round((all - value) * weight);
    const share = round(total - used);
    used = total;
    return share;
  });
  return {...p, values};
}
export function windTable(m: MapObject, ids: string[]) {
  return ids.map((id) => m.pins?.[pinIndex(id)]?.windRose?.values.join("\t")).join("\n");
}
export function pasteWind(m: MapObject, ids: string[], text: string) {
  let rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .split(/\t|,| +/)
        .map((v) => v.trim()),
    );
  if (!ids.length) throw Error(t('풍향도를 먼저 선택하세요.'));
  // Accept directional headings across the top or down the first column.
  const headings = (row: string[]) => [8, 16].includes(row.length) && compass(row.length).every((n, i) => row[i] === n);
  if (headings(rows[0])) rows = rows.slice(1);
  else if (rows.length && headings(rows.map((row) => row[0])) && rows.every((r) => r.length === ids.length + 1))
    rows = ids.map((_, i) => rows.map((r) => r[i + 1]));
  if (rows.length !== ids.length) throw Error(t('선택한 관측소 {0}곳에 맞춰 한 곳당 한 행씩 입력하세요.', ids.length));
  const table = new Map(
    ids.map((id, i) => {
      const row = rows[i].map((v) => v.replace(/%$/, "").trim());
      if (![8, 16].includes(row.length)) throw Error(t('{0}행 · 북쪽부터 8개 또는 16개 값을 입력하세요.', i + 1));
      const nums = row.map((v, j) => {
        if (!v || !Number.isFinite(+v) || +v < 0 || +v > 100)
          throw Error(t('{0}행 {1}열 · 0~100 사이의 수가 필요합니다.', i + 1, (j + 1)));
        return +v;
      });
      return [pinIndex(id), nums] as const;
    }),
  );
  return changeWind(m, ids, (p, i) => ({...p, values: table.get(i)!}));
}
