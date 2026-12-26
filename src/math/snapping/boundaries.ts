import { t } from "../../i18n/index.js";
import {circleEdge, polyline, type Edge} from "../../graphics/snap/edges.js";
import {outlineEdges} from "../../graphics/snap/outline.js";
import type {Boundary} from "../../graphics/snap/pick.js";
import {axesInfo, axisPath} from "../axes.js";
import {coordinates, length} from "../coordinates.js";
import {parentsOf} from "../dependencies.js";
import {measuredEllipse} from "../ellipse.js";
import {kindTitle} from "../edit.js";
import {pathKinds, pointKinds, type Source, type Declaration} from "../source.js";
import type {MathInspection, MathScene, Vec} from "../types.js";

export type View = {scene: Pick<MathScene, "width" | "height">; inspection: MathInspection};
const straight = new Set(["Line", "Segment", "Vector", "Ray", "AngleBisector", "PerpendicularLine", "ParallelLine"]);
const graphs = new Set([
  "Function",
  "FunctionGraph",
  "Parametric",
  "ParametricCurve",
  "Polynomial",
  "Quadratic",
  "QuadraticFD",
  "Hyperbola",
  "Conic5",
]);

/** Use the same ClassGeo geometry as the hit overlay. Exact supports avoid
 * dashed-line gaps, arrowheads, endpoint decorations and print rounding. */
export function pathBoundary(s: Source, q: Declaration, v: View, path: string, z: number): Boundary {
  const {points, frame} = v.inspection;
  const {id, kind, fields} = q;
  const item: Boundary = {
    id,
    kind: straight.has(kind) || graphs.has(kind) ? "line" : "shape",
    label: kindTitle(q) + " " + id,
    edges: [],
    path,
  };
  const refs = parentsOf(s, q)
    .map((k) => points[k])
    .filter(Boolean);
  const [a, b] = refs;
  if ((kind === "Segment" || kind === "Vector") && a && b) {
    item.edges.push({a, b});
    item.vertices = [a, b];
    return item;
  }
  if (kind === "Polygon" && refs.length >= 3) {
    item.edges = polyline(refs, true);
    item.vertices = refs;
    return item;
  }
  if (kind === "Circle" && frame && points[fields.center]) {
    const center = points[fields.center],
      through = points[fields.through];
    const r = through ? length(center, through) : Number(fields.radius) * coordinates(frame, v.scene).scale;
    if (Number.isFinite(r) && r > 0) {
      item.edges = [circleEdge(center, r)];
      return item;
    }
  }
  // The print uses 180 chords per full ellipse. At high zoom their
  // intersections drift away from the true roots. Preserve clipped paths.
  const edges = outlineEdges(path, 0.012 / z);
  if (
    kind === "Ellipse" &&
    edges.length >= 4 &&
    length(edges[0].a, edges.at(-1)!.b) < 0.001 &&
    !/[Mm]/.test(path.slice(1))
  ) {
    const ellipse = measuredEllipse(v.inspection.parameters?.[id]);
    if (ellipse) {
      item.path = ellipse.path;
      item.edges = outlineEdges(ellipse.path, 0.004 / z);
      return item;
    }
  }
  if ((kind === "Line" || kind === "Ray") && a && b && edges.length && length(a, b) > 1e-6) {
    const size = length(a, b);
    const x = (b.x - a.x) / size,
      y = (b.y - a.y) / size;
    let lo = Infinity,
      hi = -Infinity;
    for (const e of edges)
      for (const p of [e.a, e.b]) {
        const d = (p.x - a.x) * x + (p.y - a.y) * y;
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
    if (kind === "Ray") {
      lo = Math.max(0, lo);
      item.vertices = [a];
    }
    if (hi > lo) {
      item.edges = [{a: {x: a.x + lo * x, y: a.y + lo * y}, b: {x: a.x + hi * x, y: a.y + hi * y}}];
      return item;
    }
  }
  // Open and closed function endpoints can include small ink circles.
  item.edges = graphs.has(kind) ? edges.filter((e) => !e.arc) : edges;
  if (kind === "Arc" && edges.length) item.vertices = [edges[0].a, edges.at(-1)!.b];
  return item;
}
export function sheetBorder(w: number, h: number, origin: Vec = {x: 0, y: 0}): Boundary {
  const {x, y} = origin;
  const vertices = [
    {x, y},
    {x: x + w, y},
    {x: x + w, y: y + h},
    {x, y: y + h},
  ];
  return {kind: "border", label: t("작도판 가장자리"), id: "@border", edges: polyline(vertices, true), vertices};
}

export function mathBoundaries(s: Source, v: View, z: number) {
  const items: Boundary[] = [];
  const {points, paths, frame} = v.inspection;
  if (!frame) return items;
  for (const row of s.rows) {
    const {id, kind} = row;
    const note = s.notes.get(id)?.fields;
    if (row.section !== "objects" || note?.visible === "false" || note?.isGuide === "true") continue;
    if (paths[id] && pathKinds.has(kind) && note?.lineWidth !== "0") {
      const path = pathBoundary(s, row, v, paths[id], z);
      if (path.edges.length) items.push(path);
    } else if (points[id] && pointKinds.has(kind) && note?.pointSize !== "0") {
      items.push({id, kind: "point", label: t("점 {0}", id), edges: [], vertices: [points[id]]});
    }
  }
  const a = axesInfo(s, [])?.bounds;
  if (a) {
    const {canvas} = coordinates(frame, v.scene);
    const axis = (id: string, edge: Edge) => {
      const q = axisPath(s, id);
      if (q) items.push({kind: "axis", id, label: q.label, edges: [edge]});
    };
    axis("@axis:x", {a: canvas({x: a.xMin, y: 0}), b: canvas({x: a.xMax, y: 0})});
    axis("@axis:y", {a: canvas({x: 0, y: a.yMin}), b: canvas({x: 0, y: a.yMax})});
  }
  items.push(sheetBorder(v.scene.width, v.scene.height));
  return items;
}
