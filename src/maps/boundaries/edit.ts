import type {WorldMapMark, MapBoundaryStyle, BorderOverride} from "../world-types.js";
import {edgeIds, pairId, type SharedEdge} from "./network.js";
import {worldInk, type LineLayer, type BoundaryInk} from "./lines.js";

export type LinePick = {layer: LineLayer; edges: string[]};
export const dashKinds = ["solid", "dot", "dash", "long", "dashDot", "dashTwoDots", "double"] as const;
export type DashKind = (typeof dashKinds)[number];
export function dashPreset(kind: DashKind, ink: BoundaryInk): MapBoundaryStyle {
  const unit = Math.max(0.35, ink.strokeWidth);
  const dash = {
    solid: [],
    dot: [0.05, 2.8],
    dash: [3, 2.3],
    long: [7.5, 3.6],
    dashDot: [6, 2.5, 0.1, 2.5],
    dashTwoDots: [7, 2.6, 0.1, 2.6, 0.1, 2.6],
    double: [],
  }[kind].map((n) => +Math.max(0.01, n * unit).toFixed(3));
  const cap = kind === "dot" || kind === "dashDot" || kind === "dashTwoDots" ? "round" : "butt";
  if (kind === "double")
    return {
      dash,
      cap,
      stroke: ink.casing?.stroke ?? "#ffffff",
      casing: {stroke: ink.stroke, width: +(unit * 0.7).toFixed(3)},
      dashOffset: 0,
    };
  return {dash, cap, dashOffset: 0};
}
export function selectedEdges(edges: SharedEdge[], ids: string[], mode: "between" | "outline" | "each" = "between") {
  const selected = new Set(ids);
  return edges
    .filter(({ids: [a, b]}) => {
      const left = selected.has(a),
        right = selected.has(b);
      return mode === "between" ? left && right : mode === "outline" ? left !== right : left || right;
    })
    .map((q) => q.id);
}
export function overridesFor(m: WorldMapMark, layer: LineLayer) {
  return layer === "divisions" ? m.divisions?.borderOverrides : layer === "borders" ? m.borderOverrides : undefined;
}
export function getOverride(m: WorldMapMark, id: string | undefined, layer: LineLayer = "borders") {
  return id ? overridesFor(m, layer)?.find((q) => pairId(...q.ids) === id) : undefined;
}
export function lineInk(m: WorldMapMark, pick: LinePick) {
  return worldInk(m, pick.layer, getOverride(m, pick.edges.at(-1), pick.layer));
}

function setOverrides(m: WorldMapMark, pick: LinePick, patch: MapBoundaryStyle & {hidden?: boolean}) {
  const edges = new Map<string, BorderOverride>(overridesFor(m, pick.layer)?.map((q) => [pairId(...q.ids), q]));
  for (const id of pick.edges) {
    const ids = edgeIds(id);
    const prior = edges.get(id);
    const next = {...prior, ids, ...patch};
    if (!patch.hidden) delete next.hidden;
    edges.set(id, next);
  }
  return [...edges.values()];
}
export function changeBoundary(
  m: WorldMapMark,
  pick: LinePick,
  patch: MapBoundaryStyle & {hidden?: boolean},
): WorldMapMark {
  if (pick.layer === "divisions")
    return m.divisions
      ? {
          ...m,
          divisions: {
            ...m.divisions,
            ...(pick.edges.length ? {borderOverrides: setOverrides(m, pick, patch)} : patch),
            ...(m.divisions.boundaries === "none" &&
              !patch.hidden && {
                boundaries: "all",
                ...(pick.edges.length > 0 && {borderOverridesOnly: true}),
              }),
          },
        }
      : m;
  if (pick.layer === "frame") return {...m, frame: true, frameStyle: {...m.frameStyle, ...patch}};
  if (pick.layer === "coast") return {...m, coastStyle: {...m.coastStyle, ...patch}};
  if (!pick.edges.length) return {...m, borders: true, fillOnly: true, borderStyle: {...m.borderStyle, ...patch}};
  return {...m, borders: true, fillOnly: true, borderOverrides: setOverrides(m, pick, patch)};
}
function removeOverrides<T extends Pick<WorldMapMark, "borderOverrides" | "borderOverridesOnly">>(
  m: T,
  pick: LinePick,
) {
  const removed = new Set(pick.edges);
  const remaining = m.borderOverrides?.filter((r) => !removed.has(pairId(...r.ids)));
  const {borderOverrides, borderOverridesOnly, ...rest} = m;
  return remaining?.length ? {...rest, borderOverrides: remaining, borderOverridesOnly} : rest;
}

export function clearBoundary(m: WorldMapMark, pick: LinePick): WorldMapMark {
  if (pick.layer === "frame") {
    const {frameStyle, ...rest} = m;
    return rest;
  }
  if (pick.layer === "coast") {
    const {coastStyle, ...rest} = m;
    return rest;
  }
  if (pick.layer === "divisions") {
    if (!m.divisions) return m;
    if (pick.edges.length) return {...m, divisions: removeOverrides(m.divisions, pick)};
    const {country, countries, scheme, regions, isolate, boundaries, borderOverrides, borderOverridesOnly} =
      m.divisions;
    return {
      ...m,
      divisions: {
        country,
        countries,
        scheme,
        regions,
        isolate,
        boundaries,
        borderOverrides,
        borderOverridesOnly,
        ...(country === "world" && {strokeWidth: Math.max(0.12, +(m.width / 2400).toFixed(3))}),
      },
    };
  }
  if (!pick.edges.length) {
    const {borderStyle, ...rest} = m;
    return rest;
  }
  return removeOverrides(m, pick);
}
export type BoundaryHandle = "width" | "length" | "gap" | "phase" | "casing";
export const measureOf = (k: BoundaryHandle, v: BoundaryInk) => {
  if (k === "width") return v.strokeWidth;
  if (k === "length") return v.dash[0] ?? 0;
  if (k === "gap") return v.dash[1] ?? v.dash[0] ?? 0;
  if (k === "phase") return v.dashOffset;
  return v.casing?.width ?? 0;
};
export function changeDash(dash: number[], index: number, value: number) {
  const next = dash.length === 1 ? [dash[0], dash[0]] : dash.length ? dash.slice() : [2, 1.5];
  next[index] = value;
  return next;
}
/** Values are in page lengths. A snapped drag is independent of camera zoom. */
export function dragBoundary(k: BoundaryHandle, ink: BoundaryInk, delta: number, snap: boolean): MapBoundaryStyle {
  const width = k === "width" || k === "casing";
  const step = snap ? (width ? 0.25 : 1) : 0.01;
  const raw = Math.round((measureOf(k, ink) + delta) / step) * step;
  const value = +Math.max(
    k === "phase" ? -1000 : k === "casing" ? 0 : width ? 0.05 : 0.01,
    Math.min(width ? 32 : 1000, raw),
  ).toFixed(3);
  if (k === "width") return {strokeWidth: value};
  if (k === "phase") return {dashOffset: value};
  if (k === "casing") return {casing: {stroke: "#ffffff", ...ink.casing, width: value}};
  return {dash: changeDash(ink.dash, k === "length" ? 0 : 1, value)};
}
