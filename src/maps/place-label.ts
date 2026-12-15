import type {MapPin, MapPlaceLabel} from "./world-types.js";
import type {MapItem} from "./map-labels.js";
import type {MapObject} from "./map-places.js";
import {scaledPin} from "./pin-scale.js";

/** A second label has its own paper offset, independent of the leader end,
 * so dragging a card cannot drag the toponym across a map with it. */
export function placeOffset(pin: MapPin, fs: number) {
  const at = pin.placeLabel;
  const size = at?.fontSize ?? pin.fontSize ?? fs;
  const radius = pin.symbol === "none" ? 0 : (pin.radius ?? 5);
  return {size, dx: at?.dx ?? 0, dy: at?.dy ?? -(radius + size * 0.78)};
}
export function placeItem(q: MapItem): MapItem | undefined {
  const p = q.pin;
  const name = p?.placeLabel;
  if (!p || !name) return;
  const {text, ...style} = name;
  return {
    id: q.id,
    x: q.x,
    y: q.y,
    ...placeOffset(p, q.size),
    row: {id: q.id, label: text, radius: q.row.radius, ...style},
    pin: {label: text, lon: p.lon, lat: p.lat, ...style},
  };
}
export function updatePlaces<T extends MapObject>(
  m: T,
  ids: string[],
  set: (p: MapPin, id: string) => MapPlaceLabel | undefined,
): T {
  if (!m.pins || !ids.length) return m;
  const selected = new Set(ids);
  const pins = m.pins.map((p, i) => {
    const id = "pin:" + i;
    if (!selected.has(id)) return p;
    const name = set(p, id);
    if (name === p.placeLabel) return p;
    return {...p, placeLabel: name?.text.trim() ? name : undefined};
  });
  return {...m, pins};
}
export function movePlaces(m: MapObject, ids: string[], dx: number, dy: number, shift: boolean, reset: boolean) {
  if (shift) {
    if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  return updatePlaces(m, ids, (p) => {
    if (!p.placeLabel) return;
    if (reset) return {...p.placeLabel, dx: undefined, dy: undefined};
    const at = placeOffset(scaledPin(m, p), m.fontSize ?? (m.type === "worldMap" ? 24 : 18));
    return {...p.placeLabel, dx: +(at.dx + dx).toFixed(2), dy: +(at.dy + dy).toFixed(2)};
  });
}
