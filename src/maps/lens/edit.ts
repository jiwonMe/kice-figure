import {categoryKey} from "../categories/key.js";
import type {KoreaMapMark} from "../korea-map.js";
import {koreaLayout} from "../korea-geography.js";
import {koreaLocation} from "../pin-coordinates.js";
import {legendBox, scaleBox, type MapBox} from "../map-labels.js";
import {lensSource, locationAtSource} from "./geometry.js";
import type {MapLens, LensPart} from "./model.js";

type Point = {x: number; y: number};
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const round = (n: number) => Math.round(1000 * n) / 1000;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const center = (b: MapBox) => ({x: b.x + b.width / 2, y: b.y + b.height / 2});

export function lensSelection(ids: string[], paths: {id: string; d: string}[], items: (Point & {id: string})[]) {
  const selected = new Set(ids);
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  function include(x: number, y: number) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  for (const p of paths)
    if (selected.has(p.id)) {
      for (const pair of p.d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)) include(+pair[1], +pair[2]);
    }
  for (const p of items) if (selected.has(p.id)) include(p.x, p.y);
  if (!Number.isFinite(left + top + right + bottom)) return;
  return {x: left, y: top, width: right - left, height: bottom - top};
}
function findSpace(m: KoreaMapMark, p: Point, source: number, r: number) {
  const paths = koreaLayout(m).paths;
  const reserved = [...(m.insets ?? []), m.districtView, categoryKey(m)?.box, legendBox(m), scaleBox(m)].filter(
    (q): q is MapBox => !!q,
  );
  const margin = Math.min(m.width, m.height) * 0.025;
  const gap = r + margin;
  let best = {x: gap, y: gap},
    score = -Infinity;
  // Try the perimeter before the centre. Avoid other windows, the actual
  // selection, named places and the scale, then prefer an unoccupied shore.
  for (let i = 0; i <= 6; i++)
    for (let j = 0; j <= 6; j++) {
      if (i > 0 && i < 6 && j > 0 && j < 6) continue;
      const x = gap + (i / 6) * (m.width - 2 * gap),
        y = gap + (j / 6) * (m.height - 2 * gap),
        q = {x, y};
      const clearance = distance(q, p) - source - gap;
      let value = -Math.abs(clearance - r * 0.45) / Math.max(m.width, m.height);
      if (clearance <= 0) value -= 1000 - clearance;
      for (const item of m.lenses ?? []) if (distance(q, item) < gap + item.radius) value -= 500;
      for (const b of reserved)
        if (Math.hypot(x - clamp(x, b.x, b.x + b.width), y - clamp(y, b.y, b.y + b.height)) < gap) value -= 150;
      for (const a of paths) if (distance(a, q) < gap) value -= 1;
      if (value > score) {
        score = value;
        best = q;
      }
    }
  return {x: round(best.x), y: round(best.y)};
}

export function addLens(m: KoreaMapMark, box: MapBox, fitted = false): KoreaMapMark {
  if ((m.lenses?.length ?? 0) >= 8) return m;
  const p = center(box);
  if (p.x < 0 || p.y < 0 || p.x > m.width || p.y > m.height) return m;
  const ll = koreaLocation(m, p.x, p.y);
  if (!ll || !Number.isFinite(ll[0] + ll[1]) || Math.abs(ll[0] - 127.5) > 45 || Math.abs(ll[1]) >= 90) return m;
  const size = Math.min(m.width, m.height);
  const source = Math.max(size * 0.025, Math.hypot(box.width, box.height) * (fitted ? 0.59 : 0.5));
  if (source > size * 0.305) return m;
  const radius = round(clamp(source * 2.2, size * 0.168, size * 0.33));
  const spot = findSpace(m, p, source, radius);
  const pen = Math.max(0.35, (m.strokeWidth ?? 0.7) * 1.6);
  const q: MapLens = {
    ...spot,
    radius,
    lon: +ll[0].toFixed(8),
    lat: +ll[1].toFixed(8),
    zoom: round(radius / source),
    frameWidth: round(pen),
    linkWidth: round(pen * 0.7),
    dash: [round(pen * 3.2), round(pen * 1.52)],
  };
  return {...m, lenses: [...(m.lenses ?? []), q]};
}

export function patchLens(m: KoreaMapMark, i: number, patch: Partial<MapLens>): KoreaMapMark {
  if (!m.lenses?.[i]) return m;
  const lenses = m.lenses.slice();
  lenses[i] = {...lenses[i], ...patch};
  return {...m, lenses};
}
export function removeLens(m: KoreaMapMark, i: number): KoreaMapMark {
  if (!m.lenses?.[i]) return m;
  const {lenses, ...rest} = m;
  return lenses.length === 1 ? rest : {...rest, lenses: lenses.filter((_, j) => i !== j)};
}
export function zoomLens(m: KoreaMapMark, i: number, factor: number, at?: Point) {
  const q = m.lenses?.[i];
  if (!q || !(factor > 0)) return m;
  const zoom = round(clamp(q.zoom * factor, 1, 40));
  if (zoom === q.zoom) return m;
  const s = lensSource(m, q);
  const k = 1 / q.zoom - 1 / zoom;
  const anchor = at && locationAtSource(s, s.x + (at.x - q.x) * k, s.y + (at.y - q.y) * k);
  return patchLens(m, i, {...anchor, zoom});
}

export function dragLens(m: KoreaMapMark, i: number, part: LensPart, a: Point, b: Point, shift = false, alt = false) {
  const q = m.lenses?.[i];
  if (!q) return m;
  const s = lensSource(m, q);
  let dx = b.x - a.x,
    dy = b.y - a.y;
  if (shift) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  if (part === "lensSource" || part === "lensPan") {
    const k = part === "lensSource" ? 1 : -1 / q.zoom;
    const p = locationAtSource(s, s.x + dx * k, s.y + dy * k);
    return p ? patchLens(m, i, p) : m;
  }
  if (part === "lensRadius") {
    const raw = q.radius + distance(q, b) - distance(q, a);
    const radius = round(
      clamp(shift ? Math.round(raw / 5) * 5 : raw, Math.min(5, q.radius), Math.max(m.width, m.height, q.radius)),
    );
    return patchLens(m, i, {radius, ...(!alt && {zoom: round(clamp((q.zoom * radius) / q.radius, 1, 40))})});
  }
  if (part === "lensZoom") {
    const raw = q.zoom * Math.pow(2, (b.x - a.x - (b.y - a.y)) / Math.max(15, q.radius));
    return zoomLens(m, i, (shift ? Math.round(raw * 2) / 2 : raw) / q.zoom);
  }
  return patchLens(m, i, {x: round(q.x + dx), y: round(q.y + dy)});
}
