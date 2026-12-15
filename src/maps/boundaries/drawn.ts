import type {GeoProjection} from "d3-geo";
import {trackWidth} from "../../graphics/route-stroke.js";
import type {MapObject} from "../map-places.js";
import type {MapBoundaryStyle, MapRoute} from "../world-types.js";
import {landLayer} from "../land-layer.js";
import {routePath} from "../routes/path.js";
import type {RouteStyle} from "../routes/draw.js";
import {boundaryInk, boundaryMarks} from "./lines.js";

export const hasDrawnBoundary = (m: MapObject) => m.routes?.some((r) => !!r.boundary);
export const defaultBoundary = (): RouteStyle => ({
  boundary: "land",
  mode: "curve",
  strokeWidth: 0.9,
  dash: [3, 3],
  cap: "round",
  join: "round",
});
export function drawnInk(m: MapObject, style: MapBoundaryStyle) {
  return boundaryInk(style, m.stroke ?? "#111111", trackWidth(style));
}

/** Draw historical frontiers above the area fills but below modern coastline,
 * city symbols and captions. The original uncut route stays editable. */
export function drawnBoundaries(m: MapObject, land?: string, projection?: GeoProjection) {
  const layer = landLayer(land);
  for (const r of m.routes ?? []) {
    if (!r.boundary) continue;
    const path = routePath(m, r, projection);
    if (!path?.d) continue;
    layer.paint(r.boundary === "land")?.push(...boundaryMarks(path.d, drawnInk(m, r)));
  }
  return layer.marks;
}

/** Switch a route's role without disconnecting any shared anchor. */
export function asDrawnBoundary(r: MapRoute, clip: MapRoute["boundary"]): MapRoute {
  if (r.boundary === clip) return r;
  if (clip) {
    const {arrow, track, innerRatio, tieSpacing, headSize, ...line} = r;
    return {...line, strokeWidth: trackWidth(r), boundary: clip};
  }
  const {boundary, opacity, cap, join, casing, dashOffset, ...route} = r;
  return {...route, strokeWidth: trackWidth(r), dash: r.dash?.length ? r.dash : undefined};
}
