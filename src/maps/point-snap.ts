import { t as tr } from "../i18n/index.js";
import type {Mark} from "vega";
import {worldMap} from "./world-map.js";
import {koreaMap} from "./korea-map.js";
import type {MapObject} from "./map-places.js";
import {findSnap, type Boundary, type Snap} from "../graphics/snap/pick.js";
import {outlineEdges} from "../graphics/snap/outline.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {projectSites, visibleSite, routePath} from "./routes/path.js";
import {detailMap} from "./world-enlargement.js";
import {zonePath} from "./zones/path.js";

/** Pick the stroked paths used by the printer. District hit regions alone
 * include invisible borders, notably when a history map hides modern states. */
type Stroke = {d: string; id: string; label?: string};
function printedLines(m: MapObject) {
  const skip = {
    zones: undefined,
    routes: undefined,
    pins: undefined,
    pinScale: undefined,
    classes: m.classes && {...m.classes, legend: undefined},
  };
  const layer = m.type === "koreaMap" ? koreaMap({...m, ...skip}) : worldMap({...m, ...skip, enlargements: undefined});
  const paths: Stroke[] = [];
  function visit(marks: Mark[]) {
    for (const mark of marks) {
      if (mark.type === "group" && mark.clip === true) visit(mark.marks ?? []);
      if (mark.type !== "path" && mark.type !== "rect" && mark.type !== "rule") continue;
      const attrs = mark.encode?.update as Record<string, {value?: unknown}> | undefined;
      const color = attrs?.stroke?.value;
      if (
        !attrs ||
        !color ||
        color === "transparent" ||
        attrs.strokeWidth?.value === 0 ||
        attrs.strokeOpacity?.value === 0
      )
        continue;
      const id = String(paths.length);
      if (mark.type === "path") {
        const d = attrs.path?.value;
        if (typeof d === "string" && d) paths.push({id, d});
        continue;
      }
      const x = Number(attrs.x?.value ?? 0),
        y = Number(attrs.y?.value ?? 0);
      if (mark.type === "rect") {
        const w = Number(attrs.width?.value),
          h = Number(attrs.height?.value);
        if (w > 0 && h > 0) paths.push({id, label: tr("도곽"), d: `M${x} ${y}h${w}v${h}h${-w}Z`});
      } else {
        const a = Number(attrs.x2?.value ?? x),
          b = Number(attrs.y2?.value ?? y);
        if (Number.isFinite(a + b) && (x !== a || y !== b)) paths.push({id, d: `M${x} ${y}L${a} ${b}`});
      }
    }
  }
  visit(layer.marks ?? []);
  return paths;
}

/** An enlargement uses a separate projection and keeps the original pin indices.
 * Work in sheet coordinates so the hit radius stays constant on screen. */
export function mapWindow(m: MapObject, detail?: number) {
  if (m.type === "worldMap" && detail != null) {
    const q = m.enlargements?.[detail];
    if (q) return {map: detailMap(m, q), x: q.x, y: q.y};
  }
  return {map: m, x: 0, y: 0};
}

export function mapBoundaries(sheet: MapObject, outlines?: Stroke[], moving?: ReadonlySet<string>, detail?: number) {
  const {map, x, y} = mapWindow(sheet, detail);
  const entries = localBoundaries(map, outlines, moving);
  if (x || y) {
    const offset = (p: Point) => ({x: p.x + x, y: p.y + y});
    for (const row of entries) {
      row.vertices = row.vertices?.map(offset);
      for (const e of row.edges) {
        e.a = offset(e.a);
        e.b = offset(e.b);
        if (e.arc) e.arc = {...e.arc, center: offset(e.arc.center)};
      }
    }
  }
  return entries;
}

/** Keep each path and its vertices in one record. Exclude the shape
 * being edited to avoid snapping a handle to its own old position. */
function localBoundaries(m: MapObject, outlines?: Stroke[], moving?: ReadonlySet<string>) {
  const omit = new Set<string>();
  const pins = new Set<number>();
  for (const key of moving ?? []) {
    const parts = key.split(":");
    if (parts[0] === "pin") pins.add(Number(parts[1]));
    if (parts[0] === "zonePoint" || parts[0] === "zone") omit.add("zone-" + parts[1]);
    if (parts[0] === "via" || parts[0] === "road") omit.add("route-" + parts[1]);
  }
  const entries: Boundary[] = [];
  const add = (id: string, label: string, d: string, kind: Boundary["kind"], vertices?: Point[]) => {
    if (!d) return;
    entries.push({id, label, kind, edges: outlineEdges(d, 0.15), vertices});
  };
  for (const {id, d, label} of outlines ?? printedLines(m)) add("map-" + id, label ?? tr("지도 경계"), d, "border");
  m.routes?.forEach((r, i) => {
    // A shared endpoint moves all of its branches in the same gesture.
    if (omit.has("route-" + i) || pins.has(r.from) || pins.has(r.to)) return;
    const g = routePath(m, r);
    if (g)
      add(
        "route-" + i,
        tr("노선"),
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
        tr("영역 경계"),
        g.d,
        "shape",
        g.anchors.filter((p, i) => visibleSite(m, z.vertices[i], p)),
      );
  });
  if (m.pins?.length && pins.size < m.pins.length)
    entries.push({
      id: "pin",
      label: tr("지점"),
      kind: "point",
      edges: [],
      vertices: projectSites(m, m.pins).filter((p, i) => !pins.has(i) && visibleSite(m, m.pins![i], p)),
    });

  return entries;
}

/** Build only on first pointer contact in a drawing session. Administrative
 * paths and routes share the same paper tolerance as other canvas points. */
type Query = {
  moving?: ReadonlySet<string>;
  detail?: number;
  axis?: Point;
  touch?: boolean;
  previous?: Snap;
};
export function mapMagnets(m: MapObject, outlines?: Stroke[]) {
  let cache: Boundary[] | undefined, last: ReadonlySet<string> | undefined, panel: number | undefined;
  return (point: Point, scale: number, {moving, detail, axis, touch, previous}: Query = {}) => {
    if (!cache || last !== moving || panel !== detail) {
      cache = mapBoundaries(m, outlines, moving, detail);
      last = moving;
      panel = detail;
    }
    if (!axis) return findSnap(cache, point, scale, {touch, previous});
    const d = Math.hypot(point.x - axis.x, point.y - axis.y);
    if (d < 1e-7) return;
    const k = (Math.hypot(m.width, m.height) * 2) / d;
    return findSnap(cache, point, scale, {
      touch,
      previous,
      travel: {edges: [{a: axis, b: {x: axis.x + k * (point.x - axis.x), y: axis.y + k * (point.y - axis.y)}}]},
    });
  };
}
