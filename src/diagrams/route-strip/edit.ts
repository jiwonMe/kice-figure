import {nextId} from "../../science-edit.js";
import {routeLayout, routePositions, type RouteLayout} from "./layout.js";
import {routeWeights, splitLeg, mergeLeg} from "./distance.js";
import {routeRows, routeStops, type RouteRow, type RouteStop, type RouteStripMark as Strip} from "./types.js";

export type RouteChange = {next: Strip; key?: string; keys?: string[]};
export type RouteTextField = "caption" | "label" | "distance";
export const hubKey = "rsText:hub";
export const rowKey = (i: number) => "rsRow:" + i;
export const stopKey = (i: number, j: number) => "rsStop:" + i + ":" + j;
export const legKey = (i: number, j: number) => "rsLeg:" + i + ":" + j;
export const routeTextKey = (i: number, j: number, field: RouteTextField) => "rsText:" + i + ":" + j + ":" + field;
export function routeStripPart(m: Strip, key?: string) {
  if (!key?.startsWith("rs")) return;
  if (key === hubKey && m.hub) return {kind: "hub" as const, i: 0, row: m.rows[0], path: ["hub", "label"]};
  const [kind, r, s, k] = key.split(":");
  const i = Number(r),
    j = Number(s);
  const row = m.rows[i];
  if (!row) return;
  const lead = ["rows", i];
  if (kind === "rsRow") return {kind: "row" as const, i, row, path: lead};
  const stop = row.stops[j];
  if (!stop) return;
  const path = [...lead, "stops", j];
  if (kind === "rsStop") return {kind: "stop" as const, i, j, row, stop, path, end: !j || j === row.stops.length - 1};
  if (kind === "rsLeg" && j > 0) return {kind: "leg" as const, i, j, row, stop, path};
  if (kind === "rsText" && (k === "caption" || k === "label" || k === "distance") && stop[k])
    return {kind: "text" as const, i, j, row, stop, path: [...path, k], field: k as RouteTextField};
}

export function patchRow(m: Strip, i: number, patch: Partial<RouteRow>): Strip {
  if (!m.rows[i]) return m;
  const row = {...m.rows[i], ...patch};
  if (row.spacing === "distance" && !routeWeights(row)) {
    // A new unit or a symbolic leg can no longer drive proportional
    // positions. Retain the current drawing until a layout is chosen.
    const before = m.rows[i];
    if (before.stops.length === row.stops.length) {
      const at = routePositions(before);
      row.stops = row.stops.map((p, j) => (j && j < row.stops.length - 1 ? {...p, at: at[j]} : p));
    }
    delete row.spacing;
  }
  return {...m, rows: m.rows.with(i, row)};
}
export function patchStop(m: Strip, i: number, j: number, patch: Partial<RouteStop>): Strip {
  const stops = m.rows[i]?.stops;
  if (!stops?.[j]) return m;
  return patchRow(m, i, {stops: stops.with(j, {...stops[j], ...patch})});
}
export function spaceRow(m: Strip, i: number, spacing: RouteRow["spacing"] = "equal") {
  const row = m.rows[i];
  if (!row || (spacing === "distance" && !routeWeights(row))) return m;
  return patchRow(m, i, {spacing, stops: row.stops.map(({at, ...stop}) => stop)});
}

export function addRoute(m: Strip, i: number, copy = false): RouteChange {
  const row = m.rows[i];
  if (!row || m.rows.length >= routeRows) return {next: m};
  const id = nextId(m.rows, "R");
  const first = structuredClone(row.stops[0]);
  delete first.at;
  const stops = copy
    ? structuredClone(row.stops)
    : [first, {id: nextId([first], "S"), ...(!m.hub && {label: {text: "도착"}}), distance: {text: "30 km"}}];
  const rows = m.rows.slice();
  rows.splice(i + 1, 0, copy ? {...row, id, stops} : {id, stops});
  return {next: {...m, rows}, key: rowKey(i + 1)};
}

export function insertStop(m: Strip, i: number, j: number, fraction = 0.5): RouteChange {
  const row = m.rows[i],
    stops = row?.stops.slice();
  if (!stops?.[j] || j === 0 || stops.length >= routeStops || !(fraction > 0 && fraction < 1)) return {next: m};
  const stop: RouteStop = {id: nextId(stops, "S"), caption: {text: "경유지"}};
  const halves = splitLeg(stops[j].distance, fraction);
  if (halves) {
    stop.distance = halves[0];
    stops[j] = {...stops[j], distance: halves[1]};
  }
  if (fraction !== 0.5 || stops.some((p) => p.at != null)) {
    const a = routePositions(row);
    // Pin only the neighbouring stations. Elsewhere the automatic layout
    // remains responsive to new weights and further insertions.
    if (j > 1) stops[j - 1] = {...stops[j - 1], at: a[j - 1]};
    if (j < stops.length - 1) stops[j] = {...stops[j], at: a[j]};
    stop.at = a[j - 1] + fraction * (a[j] - a[j - 1]);
    if (!(stop.at > a[j - 1] && stop.at < a[j])) return {next: m};
  }
  stops.splice(j, 0, stop);
  return {next: patchRow(m, i, {stops}), key: stopKey(i, j)};
}
export function removeRouteStripPart(m: Strip, key: string): Strip | undefined {
  const part = routeStripPart(m, key);
  if (!part) return;
  if (part.kind === "hub") return toggleRouteHub(m);
  const {i, row} = part;
  if (part.kind === "row") return m.rows.length < 2 ? m : {...m, rows: m.rows.filter((_, n) => n !== i)};
  const {j} = part;
  if (part.kind === "text" || part.kind === "leg")
    return patchStop(m, i, j, {[part.kind === "leg" ? "distance" : part.field]: undefined});
  if (part.end) return m;
  const stops = row.stops.slice();
  stops[j + 1] = {...stops[j + 1], distance: mergeLeg(stops[j].distance, stops[j + 1].distance)};
  stops.splice(j, 1);
  return patchRow(m, i, {stops});
}

export const stopIndex = (i: number, j: number) => i * routeStops + j;
export const stopAddress = (index: number) => [Math.floor(index / routeStops), index % routeStops] as const;

/** Drag a set of stations as a rigid group in page space. The same dx
 * works on reversed rows. Also snap to unselected columns across rows. */
export function moveStops(
  m: Strip,
  indices: number[],
  dx: number,
  snap = 0,
  step = false,
  layout: RouteLayout = routeLayout(m),
) {
  const set = new Set(indices);
  const selected = (i: number, j: number) => set.has(stopIndex(i, j));
  let min = -Infinity,
    max = Infinity;
  const goals: number[] = [];
  const refs = layout.rows.flatMap((r) => r.stops.filter((s) => !s.end && !selected(r.i, s.j)).map((s) => s.center.x));
  const selectedRows = new Set<number>();
  for (const index of set) {
    const [i, j] = stopAddress(index);
    const row = layout.rows[i];
    if (!row?.stops[j] || row.stops[j].end) continue;
    const {stops, dir} = row;
    selectedRows.add(i);
    const station = stops[j],
      x = station.center.x;
    for (const d of [-1, 1]) {
      const k = j + d,
        other = stops[k];
      if (selected(i, k) && !other.end) continue;
      const safe = station.radius + other.radius + layout.sw * 2;
      const allowed = Math.max(0, Math.abs(x - other.center.x) - safe);
      if (dir * d > 0) max = Math.min(max, allowed);
      else min = Math.max(min, -allowed);
    }
    if (!step)
      goals.push(
        ...refs.map((p) => p - x),
        m.width * (dir > 0 ? j / (stops.length - 1) : 1 - j / (stops.length - 1)) - x,
        (stops[j - 1].center.x + stops[j + 1].center.x) / 2 - x,
      );
    else if (!goals.length) goals.push((Math.round(((x + dx) * 20) / m.width) * m.width) / 20 - x);
  }
  if (!selectedRows.size) return m;
  const nearest = goals
    .filter((g) => g >= min && g <= max && (step || Math.abs(g - dx) < snap))
    .sort((a, b) => Math.abs(a - dx) - Math.abs(b - dx))[0];
  const delta = Math.min(max, Math.max(min, nearest ?? dx));
  if (!delta || !Number.isFinite(delta)) return m;
  const rows = m.rows.map((row, i) => {
    if (!selectedRows.has(i)) return row;
    const g = layout.rows[i];
    return {
      ...row,
      stops: row.stops.map((s, j) => {
        if (g.stops[j].end) return s;
        return {...s, at: g.stops[j].at + (selected(i, j) ? (delta * g.dir) / m.width : 0)};
      }),
    };
  });
  return {...m, rows};
}
/** Turn a repeated destination into one linked label. Distinct names stay
 * as labelled junctions rather than being silently discarded. */
export function toggleRouteHub(m: Strip): Strip {
  if (m.hub) {
    const {hub, ...strip} = m;
    return {
      ...strip,
      rows: m.rows.map((row) => {
        const end = row.stops.at(-1)!;
        return end.label?.text || end.caption?.text
          ? row
          : {...row, stops: row.stops.with(-1, {...end, label: structuredClone(hub.label)})};
      }),
    };
  }
  const first = m.rows[0].stops.at(-1)!.label;
  const same = first?.text && m.rows.every((row) => JSON.stringify(row.stops.at(-1)!.label) === JSON.stringify(first));
  return {
    ...m,
    hub: {label: same ? structuredClone(first) : {text: "도착"}},
    rows: m.rows.map((row) => {
      if (!same) return row;
      const {label, ...end} = row.stops.at(-1)!;
      return {...row, stops: row.stops.with(-1, end)};
    }),
  };
}
