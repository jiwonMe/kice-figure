import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {MapObject} from "../map-places.js";
import {
  insertVertex,
  moveZones,
  patchZones,
  removeZones,
  zoneCorners,
  zoneIndices,
  type ZoneSelection,
} from "./edit.js";

export const zoneKey = (i: number, point?: number) => (point == null ? "zone:" + i : "zonePoint:" + i + ":" + point);
export function zonePartOf(m: MapObject, key?: string) {
  const found = key && /^(?:zone:(\d+)|zonePoint:(\d+):(\d+))$/.exec(key);
  if (!found) return;
  const zone = Number(found[1] ?? found[2]),
    row = m.zones?.[zone];
  if (!row) return;
  const point = found[3] === undefined ? undefined : Number(found[3]);
  if (point != null && !row.vertices[point]) return;
  return {zone, row, point};
}
// A group of zones and the vertices of one zone are separate selection scopes.
export function zoneSelectionOf(m: MapObject, keys: string[]): ZoneSelection | undefined {
  const active = zonePartOf(m, keys.at(-1));
  if (!active) return;
  const zone = active.zone,
    points: number[] = [],
    others: number[] = [];
  for (const key of new Set(keys)) {
    const part = zonePartOf(m, key);
    if (!part) continue;
    if (active.point != null) {
      if (part.zone === zone && part.point != null) points.push(part.point);
    } else if (part.point == null && part.zone !== zone) others.push(part.zone);
  }
  return {zone, points, ...(others.length && {others})};
}
export function zoneKeys(p: ZoneSelection) {
  return p.points.length
    ? p.points.map((j) => zoneKey(p.zone, j))
    : [...(p.others ?? []), p.zone].map((i) => zoneKey(i));
}
export function removeZonePart(m: MapObject, key: string) {
  const pick = zoneSelectionOf(m, [key]);
  if (pick) return removeZones(m, pick);
}
export function duplicateZones(m: MapObject, pick: ZoneSelection) {
  if (!m.zones) return;
  const add = zoneIndices(pick)
    .toSorted((a, b) => a - b)
    .map((i) => structuredClone(m.zones![i]));
  const next = {...m, zones: [...m.zones, ...add]};
  const [zone, ...others] = add.map((_, i) => m.zones!.length + i);
  const copy = {zone, points: [], others};
  // Try the opposite direction and a shorter offset near an inset or a seam.
  for (const d of [10, -10, 3, -3]) {
    const translated = moveZones(next, copy, {x: d, y: d});
    if (translated !== next) return {next: translated, pick: copy, offset: true};
  }
  return {next, pick: copy, offset: false};
}
export function reorderZone(m: MapObject, pick: ZoneSelection, dir: number) {
  const zones = m.zones,
    from = pick.zone,
    to = from + dir;
  if (!zones?.[from] || !zones[to] || pick.others?.length) return;
  return {
    next: {...m, zones: zones.with(to, zones[from]).with(from, zones[to])},
    pick: {zone: to, points: pick.points},
  };
}
type Action = "select" | "insert" | "corner" | "duplicate" | "up" | "down" | "clip" | "remove" | "whole";
export function editZonePart(m: MapObject, pick: ZoneSelection, action: Action, at?: DiagramPoint) {
  const zone = pick.zone,
    row = m.zones?.[zone];
  if (!row) return;
  const result = (next: MapObject = m, choice: ZoneSelection = pick) => ({next, keys: zoneKeys(choice)});
  switch (action) {
    case "select":
      return result(m, {zone, points: row.vertices.map((_, j) => j)});
    case "whole":
      return result(m, {zone, points: []});
    case "corner":
      return result(zoneCorners(m, pick));
    case "clip":
      return result(patchZones(m, pick, {clip: row.clip === "none" ? "land" : "none"}));
    case "remove": {
      const next = removeZones(m, pick);
      if (next !== m) return {next, keys: pick.points.length ? [zoneKey(zone)] : []};
      return;
    }
    case "insert": {
      const inserted = at && insertVertex(m, zone, at);
      if (inserted) return result(inserted.next, inserted.pick);
      return;
    }
    case "duplicate":
    case "up":
    case "down": {
      const change = action === "duplicate" ? duplicateZones(m, pick) : reorderZone(m, pick, action === "up" ? 1 : -1);
      if (change) return result(change.next, change.pick);
    }
  }
}
