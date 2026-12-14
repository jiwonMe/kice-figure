import {
  mapItems,
  pinIndex,
  overlap,
  occupiedLabelBox,
  legendBox,
  scaleBox,
  type MapItem,
  type MapBox,
} from "./map-labels.js";
import {mapRound} from "./map-edit.js";
import {pieBounds, pieKey, chartRadius} from "./pie-geometry.js";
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
    throw Error("원그래프를 먼저 선택하세요.");
  const cells = parseClipboard(input, input.includes("\t") ? "\t" : ",");
  if (cells.length !== ids.length) throw Error("선택 순서에 맞춰 " + ids.length + "행을 입력하세요.");
  const table = cells.map((row, i) => {
    if (row.length !== cols) throw Error(i + 1 + "행에 항목 " + cols + "개가 필요합니다.");
    return row.map((text, j) => {
      const raw = text
        .trim()
        .replace(/%$/, "")
        .replace(/^(\d{1,3})(,\d{3})+(\.\d+)?$/, (v) => v.replaceAll(",", ""));
      if (!raw || !Number.isFinite(+raw) || +raw < 0)
        throw Error(i + 1 + "행 " + (j + 1) + "열에 0 이상의 수를 넣으세요.");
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
    const taken = obstacles(m, points, [], s);
    const pad = 0.52 * fs;
    let least = Infinity;
    // Try the corners first, then slide along the edges. Keep the user's
    // chosen position once visible, including when the data changes.
    for (const f of [1, 0, 0.5, 0.25, 0.75])
      for (const g of [1, 0, 0.5, 0.25, 0.75]) {
        if (f * g > 0 && f < 1 && g < 1) continue;
        const x = pad + Math.max(0, m.width - b.width - 2 * pad) * f;
        const y = pad + Math.max(0, m.height - b.height - 2 * pad) * g;
        const box = {x: x - pad, y: y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad};
        const cost = taken.reduce((sum, q) => sum + overlap(q, box), 0);
        if (cost < least) {
          pieStyle.legend = {x: mapRound(x - b.x), y: mapRound(y - b.y)};
          least = cost;
        }
      }
  }
  return {...m, pieStyle};
}

function bounds(x: number, y: number, r: number) {
  return {x: x - r, y: y - r, width: r * 2, height: r * 2};
}
function obstacles(m: MapObject, points: MapItem[], ids: string[], style: PieStyle) {
  const taken = [pieKey(style)?.box, legendBox(m), scaleBox(m)].filter((q): q is MapBox => !!q);
  if (m.type === "worldMap") taken.push(...(m.enlargements ?? []));
  else taken.push(...(m.insets ?? []));
  for (const q of points) {
    if (q.pin) taken.push(bounds(q.x, q.y, Math.max(6, q.pin.radius ?? 5)));
    if (q.row.label || q.row.card || q.pin?.readout) taken.push(occupiedLabelBox(q));
    const p = q.pin?.pie;
    if (p && !ids.includes(q.id)) taken.push(pieBounds(style, p, q));
  }
  return taken;
}
/** Prefer short leaders away from the map centre. Occupied labels, map sites,
 * keys and earlier callouts all count, including on multi-selection. */
function layout(m: MapObject, points: MapItem[], ids: string[], style: PieStyle) {
  const taken = obstacles(m, points, ids, style);
  const frame = {x: 0, y: 0, width: m.width, height: m.height};
  const placements = new Map<number, {dx: number; dy: number}>();
  for (const q of points) {
    if (!ids.includes(q.id) || !q.pin) continue;
    const r = q.pin.pie ? chartRadius(style, q.pin.pie) : style.radius;
    const size = r * 1.08;
    const outward = Math.atan2(q.y - m.height / 2, q.x - m.width / 2);
    let score = Infinity,
      dx = 0,
      dy = 0;
    for (const d of [1.34, 1.9, 2.5, 3.2, 4.1])
      for (let i = 0; i < 24; i++) {
        const a = outward + (i * Math.PI) / 12;
        const inside = (v: number, max: number) => (max >= 2 * size ? Math.min(max - size, Math.max(size, v)) : v);
        const x = inside(q.x + d * r * Math.cos(a), m.width) - q.x,
          y = inside(q.y + d * r * Math.sin(a), m.height) - q.y;
        const b = bounds(q.x + x, q.y + y, size);
        const cost =
          taken.reduce((sum, p) => sum + overlap(b, p), 0) * 15 +
          (4 * size * size - overlap(b, frame)) +
          (0.026 * d - 0.016 * Math.cos(a - outward)) * r * r;
        if (cost < score) {
          dx = x;
          dy = y;
          score = cost;
        }
      }
    taken.push(bounds(q.x + dx, q.y + dy, size));
    placements.set(pinIndex(q.id), {dx: mapRound(dx), dy: mapRound(dy)});
  }
  return placements;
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
  const placements = layout(m, points, targets, style);
  const pins = m.pins?.map((pin, i) => {
    if (!targets.includes("pin:" + i)) return pin;
    const pie = pin.pie ?? {
      slices: style.series.map((_, index) => ({value: style.series.length === 3 ? [40, 35, 25][index] : 1})),
    };
    return {...pin, pie: {...pie, ...(placements.get(i) ?? {dx: mapRound(radius * 1.4), dy: 0})}};
  });
  return {...m, pieStyle: style, pins};
}
