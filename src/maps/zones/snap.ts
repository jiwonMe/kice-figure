import type {Mark} from "vega";
import {worldMap} from "../world-map.js";
import {koreaMap} from "../korea-map.js";
import type {MapObject} from "../map-places.js";
import {findSnap, type Boundary} from "../../graphics/snap/pick.js";
import {outlineEdges} from "../../graphics/snap/outline.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {projectSites, visibleSite, routePath} from "../routes/path.js";
import {zonePath} from "./path.js";

/** Pick the stroked paths used by the printer. District hit regions alone
 * include invisible borders, notably when a history map hides modern states. */
function printedLines(m: MapObject) {
  const skip = {
    zones: undefined,
    routes: undefined,
    pins: undefined,
    pinScale: undefined,
    classes: m.classes && {...m.classes, legend: undefined},
  };
  const layer = m.type === "koreaMap" ? koreaMap({...m, ...skip}) : worldMap({...m, ...skip, enlargements: undefined});
  const paths: {d: string; id: string}[] = [];
  function visit(marks: Mark[]) {
    for (const mark of marks) {
      if (mark.type === "group" && mark.clip === true) visit(mark.marks ?? []);
      if (mark.type !== "path") continue;
      const attrs = mark.encode?.update as Record<string, {value?: unknown}> | undefined;
      const d = attrs?.path?.value;
      if (
        typeof d !== "string" ||
        !attrs?.stroke?.value ||
        attrs.stroke.value === "transparent" ||
        attrs.strokeWidth?.value === 0
      )
        continue;
      paths.push({id: String(paths.length), d});
    }
  }
  visit(layer.marks ?? []);
  return paths;
}

/** Keep each path and its vertices in one record. Exclude the shape
 * being edited to avoid snapping a handle to its own old position. */
export function mapBoundaries(m: MapObject, outlines?: {d: string; id: string}[], moving?: ReadonlySet<string>) {
  const omit = new Set<string>();
  for (const key of moving ?? []) {
    const parts = key.split(":");
    if (parts[0] === "zonePoint" || parts[0] === "zone") omit.add("zone-" + parts[1]);
    if (parts[0] === "via" || parts[0] === "road") omit.add("route-" + parts[1]);
  }
  const entries: Boundary[] = [];
  const add = (id: string, label: string, d: string, kind: Boundary["kind"], vertices?: Point[]) => {
    if (!d) return;
    entries.push({id, label, kind, edges: outlineEdges(d, 0.15), vertices});
  };
  for (const {id, d} of outlines ?? printedLines(m)) add("map-" + id, "지도 경계", d, "border");
  m.routes?.forEach((r, i) => {
    if (omit.has("route-" + i)) return;
    const g = routePath(m, r);
    if (g)
      add(
        "route-" + i,
        "노선",
        g.d,
        "line",
        g.anchors.filter((p, i) => visibleSite(m, g.sites[i], p)),
      );
  });
  m.zones?.forEach((z, i) => {
    if (omit.has("zone-" + i)) return;
    const g = zonePath(m, z);
    if (g)
      add(
        "zone-" + i,
        "영역 경계",
        g.d,
        "shape",
        g.anchors.filter((p, i) => visibleSite(m, z.vertices[i], p)),
      );
  });
  if (m.pins?.length)
    entries.push({
      id: "pin",
      label: "지점",
      kind: "point",
      edges: [],
      vertices: projectSites(m, m.pins).filter((p, i) => visibleSite(m, m.pins![i], p)),
    });

  return entries;
}

/** Build only on first pointer contact in a drawing session. Administrative
 * paths and routes share the same paper tolerance as other canvas points. */
export function zoneMagnets(m: MapObject, outlines?: {d: string; id: string}[]) {
  let cache: Boundary[] | undefined;
  return (point: Point, scale: number, skip?: number, axis?: Point) => {
    const all = (cache ??= mapBoundaries(m, outlines));
    const selected = skip == null ? all : all.filter((t) => t.id !== "zone-" + skip);
    if (!axis) return findSnap(selected, point, scale);
    const d = Math.hypot(point.x - axis.x, point.y - axis.y);
    if (d < 1e-7) return;
    const k = (Math.hypot(m.width, m.height) * 2) / d;
    return findSnap(selected, point, scale, {
      travel: {edges: [{a: axis, b: {x: axis.x + k * (point.x - axis.x), y: axis.y + k * (point.y - axis.y)}}]},
    });
  };
}
