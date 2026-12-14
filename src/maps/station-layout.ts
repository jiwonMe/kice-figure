import {pinIndex, overlap, occupiedLabelBox, legendBox, scaleBox, type MapItem, type MapBox} from "./map-labels.js";
import {mapRound} from "./map-edit.js";
import {pieBounds, pieKey, chartRadius} from "./pie-geometry.js";
import {windKey, windLayout} from "./wind/geometry.js";
import type {MapObject} from "./map-places.js";

type Style = "pie" | "wind";
export function placeKey(m: MapObject, points: MapItem[], b: MapBox, fs: number) {
  let place = {x: 0, y: 0};
  const taken = obstacles(m, points, []);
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
        place = {x: mapRound(x - b.x), y: mapRound(y - b.y)};
        least = cost;
      }
    }
  return place;
}

function bounds(x: number, y: number, r: number) {
  return {x: x - r, y: y - r, width: r * 2, height: r * 2};
}
function obstacles(m: MapObject, points: MapItem[], ids: string[], style?: Style) {
  const taken = [pieKey(m.pieStyle)?.box, windKey(m.windStyle)?.box, legendBox(m), scaleBox(m)].filter(
    (q): q is MapBox => !!q,
  );
  if (m.type === "worldMap") taken.push(...(m.enlargements ?? []));
  else taken.push(...(m.insets ?? []));
  for (const q of points) {
    if (q.pin) taken.push(bounds(q.x, q.y, Math.max(6, q.pin.radius ?? 5)));
    if (q.row.label || q.row.card || q.pin?.readout) taken.push(occupiedLabelBox(q));
    const p = q.pin?.pie;
    if (p && m.pieStyle && (style !== "pie" || !ids.includes(q.id))) taken.push(pieBounds(m.pieStyle, p, q));
    if (q.pin?.windRose && m.windStyle && (style !== "wind" || !ids.includes(q.id)))
      taken.push(windLayout(m.windStyle, q.pin.windRose, q).box);
  }
  return taken;
}
/** Prefer short leaders away from the map centre. Occupied labels, map sites,
 * keys and earlier callouts all count, including on multi-selection. */
export function placeStationCharts(m: MapObject, points: MapItem[], ids: string[], style: Style) {
  const taken = obstacles(m, points, ids, style);
  const frame = {x: 0, y: 0, width: m.width, height: m.height};
  const placements = new Map<number, {dx: number; dy: number}>();
  for (const q of points) {
    if (!ids.includes(q.id) || !q.pin) continue;
    const pie = m.pieStyle,
      wind = m.windStyle;
    const r =
      style === "pie" && pie
        ? q.pin.pie
          ? chartRadius(pie, q.pin.pie)
          : pie.radius
        : style === "wind" && wind
          ? q.pin.windRose
            ? windLayout(wind, q.pin.windRose, q).reach
            : wind.radius
          : 0;
    if (!r) continue;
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
