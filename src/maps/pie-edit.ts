import { t } from "../i18n/index.js";
import {mapItems, pinIndex} from "./map-labels.js";
import {placeKey, placeStationCharts} from "./station-layout.js";
import {mapRound} from "./map-edit.js";
import {pieKey, chartRadius} from "./pie-geometry.js";
import {pieFont, validatePies, type PinPie, type PieStyle, type PieSeries} from "./pin-pie.js";
import type {MapObject} from "./map-places.js";
import {parseClipboard, clipboardField} from "../workspace/sheet.js";

const gray = ["#ffffff", "#c9c9c9", "#838383", "#ececec", "#a4a4a4"];
function item(i: number): PieSeries {
  const fill = gray[i % gray.length];
  return {
    text: String.fromCharCode(65 + i),
    fill,
    ...(i >= gray.length && {pattern: {kind: "dots" as const, spacing: 4, size: 0.68}}),
  };
}
export function changePies(m: MapObject, ids: string[], fn: (p: PinPie, i: number) => PinPie): MapObject {
  const use = new Set(ids.map(pinIndex));
  return {...m, pins: m.pins?.map((pin, i) => (use.has(i) && pin.pie ? {...pin, pie: fn(pin.pie, i)} : pin))};
}
export function resizePie(style: PieStyle, p: PinPie, r: number): PinPie {
  const radius = mapRound(Math.min(600, Math.max(3, r)));
  const ratio = radius / chartRadius(style, p);
  const copy: PinPie = structuredClone(p);
  if (radius === style.radius) delete copy.radius;
  else copy.radius = radius;
  for (const v of copy.slices)
    for (const k of ["dx", "dy", "elbow"] as const) if (v[k] != null) v[k] = mapRound(v[k] * ratio);
  if (copy.center)
    for (const k of ["fontSize", "leading"] as const)
      if (copy.center[k] != null) copy.center[k] = Math.max(0.01, mapRound(copy.center[k] * ratio));
  return copy;
}
export function rotatePie(p: PinPie, start: number): PinPie {
  const a = ((start - (p.start ?? 0)) * Math.PI) / 180;
  const c = Math.cos(a),
    s = Math.sin(a);
  return {
    ...p,
    start,
    slices: p.slices.map((q) => {
      if (q.dx == null && q.dy == null) return q;
      const x = q.dx ?? 0,
        y = q.dy ?? 0;
      return {...q, dx: mapRound(x * c - y * s), dy: mapRound(x * s + y * c)};
    }),
  };
}

export function pieData(m: MapObject, ids: string[]) {
  return ids.map((id) => m.pins?.[pinIndex(id)]?.pie?.slices.map((q) => clipboardField(q.value)).join("\t")).join("\n");
}
/** Only selected sites, in the examiner's selection order. Reject partial
 * rows and missing observations before writing anything. */
export function pastePies(m: MapObject, ids: string[], input: string) {
  const cols = m.pieStyle?.series.length;
  if (!cols || !ids.length || ids.some((id) => !m.pins?.[pinIndex(id)]?.pie))
    throw Error(t('원그래프를 먼저 선택하세요.'));
  const cells = parseClipboard(input, input.includes("\t") ? "\t" : ",");
  if (cells.length !== ids.length) throw Error(t('선택 순서에 맞춰 {0}행을 입력하세요.', ids.length));
  const table = cells.map((row, i) => {
    if (row.length !== cols) throw Error(t('{0}행에 항목 {1}개가 필요합니다.', i + 1, cols));
    return row.map((text, j) => {
      const raw = text
        .trim()
        .replace(/%$/, "")
        .replace(/^(\d{1,3})(,\d{3})+(\.\d+)?$/, (v) => v.replaceAll(",", ""));
      if (!raw || !Number.isFinite(+raw) || +raw < 0)
        throw Error(t('{0}행 {1}열에 0 이상의 수를 넣으세요.', i + 1, (j + 1)));
      return +raw;
    });
  });
  const changes = new Map(ids.map((id, j) => [pinIndex(id), table[j]]));
  const next = changePies(m, ids, (p, i) => ({
    ...p,
    slices: p.slices.map((q, j) => ({...q, value: changes.get(i)![j]})),
  }));
  validatePies(next);
  return next;
}

/** Keep the nearest outside edges of a legend fixed as its text, font or
 * row count changes. Explicit moves never run through this function. */
export function stylePies(m: MapObject, patch: Partial<PieStyle>): MapObject {
  if (!m.pieStyle) return m;
  const s = {...m.pieStyle, ...patch};
  const a = pieKey(m.pieStyle)?.box,
    b = pieKey(s)?.box;
  if (s.legend && a && b) {
    const x = a.x + (a.x + a.width / 2 > m.width / 2 ? a.width - b.width : 0);
    const y = a.y + (a.y + a.height / 2 > m.height / 2 ? a.height - b.height : 0);
    if (x !== b.x || y !== b.y)
      s.legend = {...s.legend, x: mapRound(s.legend.x + x - b.x), y: mapRound(s.legend.y + y - b.y)};
  }
  return {...m, pieStyle: s};
}
export function renameSeries(m: MapObject, i: number, text: string) {
  if (!m.pieStyle?.series[i]) return m;
  return stylePies(m, {series: m.pieStyle.series.map((v, j) => (i === j ? {...v, text} : v))});
}
export function changeSeries(m: MapObject, remove?: number): MapObject {
  const s = m.pieStyle;
  if (!s) return m;
  const n = s.series.length;
  if (remove === undefined ? n >= 10 : n <= 2 || !s.series[remove]) return m;
  const series = remove === undefined ? [...s.series, item(n)] : s.series.filter((_, i) => i !== remove);
  const pins = m.pins?.map((q) => {
    if (!q.pie) return q;
    const slices = remove === undefined ? [...q.pie.slices, {value: 0}] : q.pie.slices.filter((_, i) => i !== remove);
    return {...q, pie: {...q.pie, slices}};
  });
  const next = stylePies({...m, pins}, {series});
  validatePies(next);
  return next;
}

export function withPieKey(m: MapObject, show: boolean, points = mapItems(m, [])): MapObject {
  const s = m.pieStyle;
  if (!s) return m;
  const pieStyle = {...s};
  if (!show) delete pieStyle.legend;
  else if (!s.legend) {
    const fs = pieFont(s);
    const b = pieKey({...s, legend: {x: 0, y: 0}})!.box;
    pieStyle.legend = placeKey(m, points, b, fs);
  }
  return {...m, pieStyle};
}

export function setPies(
  m: MapObject,
  ids: string[],
  mode: "add" | "remove" | "fit",
  points = mapItems(m, []),
): MapObject {
  const use = ids.filter((id) => !!m.pins?.[pinIndex(id)]);
  if (!use.length) return m;
  if (mode === "remove") {
    const pins = m.pins?.map((q, i) => {
      if (!use.includes("pin:" + i)) return q;
      const copy = {...q};
      delete copy.pie;
      return copy;
    });
    return {...m, pins, pieStyle: pins?.some((q) => q.pie) ? m.pieStyle : undefined};
  }
  const radius = mapRound(Math.max(16, Math.min(84, Math.min(m.width, m.height) * 0.16)));
  const style = m.pieStyle ?? {radius, series: [item(0), item(1), item(2)]};
  const targets = mode === "fit" ? use : use.filter((id) => !m.pins![pinIndex(id)].pie);
  if (!targets.length) return m;
  const placements = placeStationCharts({...m, pieStyle: style}, points, targets, "pie");
  const pins = m.pins?.map((pin, i) => {
    if (!targets.includes("pin:" + i)) return pin;
    const pie = pin.pie ?? {
      slices: style.series.map((_, index) => ({value: style.series.length === 3 ? [40, 35, 25][index] : 1})),
    };
    return {...pin, pie: {...pie, ...(placements.get(i) ?? {dx: mapRound(radius * 1.4), dy: 0})}};
  });
  return {...m, pieStyle: style, pins};
}
