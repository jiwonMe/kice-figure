import type {WorldMapMark} from "./world-types.js";
import {coordinateGrid} from "./coordinate-grid.js";
import {scaleMap} from "./map-size.js";

/** Compute the shared paper rectangle without recentering the geography.
 * Any protruding cards and guide labels already have a symmetric extent. */
export function mapEnvelope(m: WorldMapMark, w = m.width, h = m.height) {
  let x = (m.width - w) / 2,
    y = (m.height - h) / 2;
  let right = x + w,
    bottom = y + h;
  if (!coordinateGrid(m))
    for (const panel of m.enlargements ?? []) {
      const padding = (panel.strokeWidth ?? 0.9) * 0.5;
      x = Math.min(x, panel.x - padding);
      y = Math.min(y, panel.y - padding);
      right = Math.max(right, panel.x + panel.width + padding);
      bottom = Math.max(bottom, panel.y + panel.height + padding);
    }
  return {x, y, width: right - x, height: bottom - y};
}
type Page = {width: number; height: number};
export function fitMapWindows(m: WorldMapMark, page: Page) {
  if (!m.enlargements?.length || coordinateGrid(m)) return m;
  const b = mapEnvelope(m);
  if (m.x + b.x >= 0 && m.y + b.y >= 0 && m.x + b.x + b.width <= page.width && m.y + b.y + b.height <= page.height)
    return m;
  const k = Math.min(1, (page.width * 0.94) / b.width, (page.height * 0.94) / b.height);
  const next = k < 1 ? scaleMap(m, k) : {...m};
  next.x = +((page.width - b.width * k) / 2 - b.x * k).toFixed(5);
  next.y = +((page.height - b.height * k) / 2 - b.y * k).toFixed(5);
  return next;
}
