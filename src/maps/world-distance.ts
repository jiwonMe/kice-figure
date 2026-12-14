import {geoDistance} from "d3-geo";
import type {Mark} from "vega";
import {coordinateGrid} from "./coordinate-grid.js";
import {roundDistance, scaleRect, scaleMarks} from "./map-scale.js";
import type {WorldMapMark, WorldScaleBar} from "./world-types.js";
import {locationAt, mapProjection} from "./world-projection.js";

// Mean radius (2a+b)/3, in km. A local spherical scale, not a global
// pixels-per-degree constant or an ellipsoidal survey measurement.
const earthKm = 6371.0088;
const rounded = (x: number) => +x.toFixed(5);
function ruler(m: WorldMapMark, {x, y}: WorldScaleBar) {
  if (coordinateGrid(m) || x < 0 || x >= m.width || y < 0 || y > m.height) return;
  const p = mapProjection(m),
    left = locationAt(m, x, y, p);
  if (!left) return;
  return (w: number) => {
    if (w < 0 || w > m.width - x + 1e-7) return;
    const end = locationAt(m, x + w, y, p);
    if (end) return geoDistance(left, end) * earthKm;
  };
}
export function distanceAt(m: WorldMapMark, bar: WorldScaleBar, width: number) {
  return ruler(m, bar)?.(width);
}

// Find the first solution on the visible side. Inversion can fail at
// the limb of a globe and after crossing the cut of a cylindrical map.
function lengthFor(distance: (w: number) => number | undefined, km: number, limit: number) {
  if (!(km > 0 && limit > 0)) return;
  let low = 0,
    high = limit / 64;
  while (high < limit) {
    const d = distance(high);
    if (d == null || d >= km) break;
    low = high;
    high = Math.min(limit, high * 1.5);
  }
  for (let i = 0; i < 36; i++) {
    const mid = (low + high) / 2,
      d = distance(mid);
    if (d == null || d > km) high = mid;
    else low = mid;
  }
  const w = (low + high) / 2,
    d = distance(w);
  if (d != null && Math.abs(d - km) < Math.max(1e-6, km * 1e-7)) return w;
}
export function worldBarLayout(m: WorldMapMark, bar = m.scaleBar) {
  if (!bar) return;
  const dist = ruler(m, bar);
  if (!dist) return;
  const s = bar.fontSize ?? 15;
  let w = Math.min(m.width - bar.x, Math.max(m.width * 0.17, s * 2.8));
  let km = bar.km;
  if (km == null) {
    for (let i = 0; i < 7; i++, w *= 0.72) {
      const d = dist(w);
      if (d && w >= s * 1.42) {
        const step = roundDistance(d);
        const candidate = lengthFor(dist, step, m.width - bar.x);
        if (
          candidate != null &&
          candidate >= s * (0.57 + String(step).length * 0.25) &&
          bar.x + candidate + s * (1.68 + String(step).length * 0.25) <= m.width
        ) {
          km = step;
          break;
        }
      }
    }
  }
  if (km == null) return;
  const width = lengthFor(dist, km, m.width - bar.x);
  if (!width) return;
  const data = {...bar, km};
  return {bar: data, width, rect: scaleRect(data, width)};
}
export function defaultWorldBar(m: WorldMapMark) {
  const fontSize = rounded(Math.min(m.fontSize ?? 20, m.width * 0.062, m.height * 0.12, 16));
  for (const [u, v] of [
    [0.047, 0.935],
    [0.61, 0.935],
    [0.047, 0.18],
    [0.61, 0.18],
    [0.18, 0.88],
    [0.32, 0.82],
    [0.34, 0.62],
    [0.37, 0.5],
    [0.1, 0.5],
    [0.33, 0.3],
    [0.54, 0.48],
  ]) {
    const bar = {x: rounded(u * m.width), y: rounded(v * m.height), fontSize, strokeWidth: rounded(fontSize * 0.085)};
    const r = worldBarLayout(m, bar)?.rect;
    if (
      r &&
      !m.enlargements?.some(
        (q) => q.x + q.width > r.x && q.x < r.x + r.width && q.y + q.height > r.y && q.y < r.y + r.height,
      )
    )
      return bar;
  }
}
export function dragWorldBar(m: WorldMapMark, part: "km" | "scale", dx: number, dy: number, precise: boolean) {
  const spec = m.scaleBar;
  if (!spec) return;
  if (part === "scale") {
    const moved = {...spec, x: rounded(spec.x + dx), y: rounded(spec.y + dy)};
    return worldBarLayout(m, moved) ? moved : spec;
  }
  const layout = worldBarLayout(m);
  if (!layout) return spec;
  const width = Math.min(m.width - spec.x, Math.max(0.1, layout.width + dx));
  const d = distanceAt(m, spec, width);
  if (!d) return spec;
  const km = precise ? Math.max(0.001, +d.toFixed(3)) : roundDistance(d);
  const next = {...spec, km};
  return worldBarLayout(m, next) ? next : spec;
}
export function worldBarMarks(m: WorldMapMark): Mark[] {
  const info = worldBarLayout(m);
  if (!info) return [];
  const {bar, width, rect} = info;
  const marks = scaleMarks(bar, width);
  if (bar.framed) {
    const val = <const T>(value: T) => ({value});
    const gap = (bar.fontSize ?? 15) * 0.26;
    marks.unshift({
      type: "rect",
      encode: {
        update: {
          x: val(rect.x - gap),
          y: val(rect.y - gap),
          width: val(rect.width + 2 * gap),
          height: val(rect.height + 2 * gap),
          stroke: val("#111111"),
          strokeWidth: val((bar.strokeWidth ?? 1.15) * 0.63),
          fill: val("#ffffff"),
        },
      },
    });
  }
  return marks;
}
