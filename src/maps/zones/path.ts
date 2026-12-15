import {geoArea, geoPath, geoRotation, type GeoProjection} from "d3-geo";
import {curvePath} from "../../graphics/cubic.js";
import {roundedPath} from "../../graphics/curve-ruler.js";
import {coordinateGrid} from "../coordinate-grid.js";
import type {MapObject} from "../map-places.js";
import {mapProjection, onGlobe, radial} from "../world-projection.js";
import type {MapZone, WorldMapMark} from "../world-types.js";
import {pair, projectSites} from "../routes/path.js";

export const zoneFill = (z: Omit<MapZone, "vertices">) => z.fill ?? (z.pattern ? "#ffffff" : "#999999");
export const zoneWidth = (z: Omit<MapZone, "vertices">) => z.strokeWidth ?? (z.stroke ? 1 : 0);

// Don't connect both sides of a cut with a chord across the whole sheet.
// Only at the seam or horizon, let d3 split and close the smaller spherical
// face. Ordinary diagrams retain their editable paper curves exactly.
function crossesCut(m: WorldMapMark, z: MapZone, projection: GeoProjection) {
  if (coordinateGrid(m)) return false;
  const ring = z.vertices;
  if (radial(m)) return ring.some((p) => !onGlobe(m, p.lon, p.lat));
  if (m.seam === "atlantic") {
    const coords = ring.concat(ring[0]).map(pair);
    const trace = geoPath(mapProjection(m).clipExtent(null))({type: "LineString", coordinates: coords});
    return trace?.includes("M", 1);
  }
  const rotate = geoRotation(projection.rotate());
  const x = ring.map((p) => rotate(pair(p))[0]);
  return x.some((a, i) => Math.abs(a - x[(i + 1) % x.length]) > 180);
}
export function zonePath(m: MapObject, z: MapZone, world?: GeoProjection) {
  const projection = m.type === "worldMap" ? (world ?? mapProjection(m)) : undefined;
  const anchors = projectSites(m, z.vertices, projection);
  if (anchors.length < 3) return;
  if (m.type === "worldMap" && projection && crossesCut(m, z, projection)) {
    const ring = z.vertices.concat(z.vertices[0]).map(pair);
    const polygon = {type: "Polygon" as const, coordinates: [ring]};
    if (geoArea(polygon) > 2 * Math.PI) ring.reverse();
    const d = geoPath(projection)(polygon);
    if (d) return {d, anchors};
    return;
  }
  if (anchors.some((p) => !Number.isFinite(p.x + p.y))) return;
  const knots =
    z.mode === "straight"
      ? anchors
      : roundedPath(
          anchors.map((p, i) => (z.vertices[i].corner ? {...p, smooth: false} : p)),
          true,
        );
  return {anchors, knots, d: curvePath([...knots, knots[0]]) + "Z"};
}
