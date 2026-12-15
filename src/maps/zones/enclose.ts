import type {MapObject} from "../map-places.js";
import {fontOf, type MapPoint} from "../map-edit.js";
import type {MapItem} from "../map-labels.js";
import {groundSite} from "../routes/draw.js";
import {appendZone} from "./edit.js";

type Shape = {id: string; d: string};
type Edge = MapPoint & {distance: number};

function corner(a: Edge, b: Edge) {
  const det = a.x * b.y - a.y * b.x;
  return {x: (a.distance * b.y - b.distance * a.y) / det, y: (a.x * b.distance - b.x * a.distance) / det};
}

// Twelve supporting lines keep the whole coast inside an editable outline,
// even for an archipelago with thousands of disconnected coastline nodes.
// A pin contributes its printed radius rather than its off-centre label.
export function encloseSelection<T extends MapObject>(m: T, ids: string[], paths: Shape[], items: MapItem[] = []) {
  if (!ids.length) return m;
  const selected = new Set(ids);
  const edges = Array.from({length: 12}, (_, i) => {
    const t = (2 * Math.PI * i) / 12;
    return {x: Math.cos(t), y: Math.sin(t), distance: -Infinity};
  });
  const insets = m.type === "koreaMap" ? (m.insets ?? []) : [];
  const frame = (x: number, y: number) =>
    insets.findIndex((b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height);
  let part: number | undefined,
    split = false;
  const feed = (x: number, y: number, rx = 0, ry = 0) => {
    const layer = frame(x, y);
    part ??= layer;
    if (part !== layer) split = true;
    for (const n of edges)
      n.distance = Math.max(n.distance, x * n.x + y * n.y + (rx || ry ? Math.hypot(n.x * rx, n.y * ry) : 0));
  };
  for (const path of paths) {
    if (!selected.has(path.id)) continue;
    for (const [, x, y] of path.d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)) {
      feed(+x, +y);
      selected.delete(path.id);
    }
  }
  const fs = fontOf(m);
  for (const {id, pin, x, y} of items) {
    if (!pin || !selected.delete(id)) continue;
    const r = pin.radius ?? fs * 0.21;
    feed(x, y, pin.area?.rx ?? r, pin.area?.ry ?? r);
  }
  // A single geographic loop cannot span two inset projections. Refuse
  // partial selections rather than silently dropping a hidden site.
  if (split || selected.size || part === undefined) return m;
  const strokeWidth = +Math.max(0.1, fs * 0.096).toFixed(3);
  const bounds = insets[part] ?? {x: 0, y: 0, width: m.width, height: m.height};
  const dx = edges[0].distance + edges[6].distance,
    dy = edges[3].distance + edges[9].distance;
  if (dx > bounds.width * 0.96 || dy > bounds.height * 0.96) return m;
  for (const pad of [0.34, 0.2, 0.12]) {
    const buffer = Math.max(strokeWidth, Math.min(fs * pad, Math.min(bounds.width, bounds.height) * 0.12));
    const lines = edges.map((n) => ({...n, distance: n.distance + buffer}));
    const vertices = [];
    for (const [i, line] of lines.entries()) {
      const q = corner(line, lines[(i + 1) % lines.length]);
      if (frame(q.x, q.y) !== part) break;
      const site = groundSite(m, q);
      if (!site) break;
      vertices.push(site);
    }
    if (vertices.length === edges.length)
      return appendZone(m, vertices, {
        name: "점선 강조",
        clip: "none",
        mode: "curve",
        fill: "transparent",
        stroke: "#161616",
        strokeWidth,
        dash: [+(strokeWidth * 2).toFixed(3), +(strokeWidth * 1.32).toFixed(3)],
      });
  }
  return m;
}
