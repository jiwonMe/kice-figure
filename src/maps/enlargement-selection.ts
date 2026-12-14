import {countryExtent} from "./world-map.js";
import {mapProjection, onGlobe} from "./world-projection.js";
import type {WorldMapMark} from "./world-types.js";
import type {DetailBox} from "./world-enlargement.js";
import type {MapItem} from "./map-labels.js";

function framed(m: WorldMapMark, left: number, top: number, right: number, bottom: number) {
  if (!Number.isFinite(left + top + right + bottom) || right < 0 || bottom < 0 || left > m.width || top > m.height)
    return;
  const width = right - left,
    height = bottom - top;
  const w = Math.max(width * 1.7, height * 1.45, 0.2),
    h = Math.max(height * 1.72, width * 0.98, 0.17);
  // A country straddling the edge of a cropped map can have its centre
  // outside the frame. Require an explicit reframe in that case.
  const x = (right + left) / 2,
    y = (top + bottom) / 2;
  if (x < 0 || y < 0 || x > m.width || y > m.height || w > m.width || h > m.height) return;
  return {x: x - w / 2, y: y - h / 2, width: w, height: h};
}
/** Use geographic extents, not screen hit targets. City states disappear
 * at some zooms even though their geometry is in the atlas. */
export function regionWindow(
  m: WorldMapMark,
  ids: string[],
  shapes: {id: string; d: string}[] = [],
): DetailBox | undefined {
  if (!ids.length) return;
  let x = Infinity,
    y = Infinity,
    x2 = -Infinity,
    y2 = -Infinity;
  function collect(u: number, v: number) {
    x = Math.min(x, u);
    y = Math.min(y, v);
    x2 = Math.max(x2, u);
    y2 = Math.max(y2, v);
  }
  if (m.divisions) {
    const selected = shapes.filter((q) => ids.includes(q.id));
    if (selected.length !== ids.length) return;
    for (const q of selected) for (const v of q.d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)) collect(+v[1], +v[2]);
  } else {
    const bounds = countryExtent(ids, m.joins);
    if (!bounds) return;
    const [[west, south], [east, north]] = bounds;
    const p = mapProjection(m);
    for (let j = 0; j <= 12; j++) {
      const u = west + (((east < west ? east + 360 : east) - west) * j) / 12;
      const v = south + ((north - south) * j) / 12;
      for (const [lon, lat] of [
        [west, v],
        [east, v],
        [u, south],
        [u, north],
      ]) {
        if (!onGlobe(m, lon, lat)) continue;
        const xy = p([lon, lat]);
        if (xy) collect(...xy);
      }
    }
  }
  return framed(m, x, y, x2, y2);
}

export function pointWindow(m: WorldMapMark, ids: string[], items: MapItem[]) {
  const points = items.filter((q) => ids.includes(q.id));
  if (!points.length) return;
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x,
    h = Math.max(...ys) - y;
  const a = Math.max(m.width * 0.044, w * 0.27),
    b = Math.max(m.height * 0.074, h * 0.38);
  return {x: x - a, y: y - b, width: w + 2 * a, height: h + 2 * b};
}
