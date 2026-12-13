import {rayObjectLayout} from "./ray-object.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {RayAnchor, RayDiagramMark, RayGuideAnchor, RayHeading} from "./ray-types.js";
import {arcPosition, degrees, orbitArc} from "../../earth/orbit-geometry.js";
import {between, directionOf, offsetPoint} from "../../graphics/diagram-vector.js";

const xy = (a: DiagramPoint) => a.x + "," + a.y;
export function rayArc(center: DiagramPoint, r: number, start: number, sweep: number) {
  const o = {id: "", cx: center.x, cy: center.y, rx: r};
  return orbitArc(o, start, sweep / 2) + orbitArc(o, start + sweep / 2, sweep / 2);
}
export type RaySurface =
  | {kind: "line"; a: DiagramPoint; b: DiagramPoint}
  | {kind: "arc"; center: DiagramPoint; radius: number; start: number; sweep: number};
export function surfacePoint(s: RaySurface, at: number) {
  return s.kind === "line" ? between(s.a, s.b, at) : offsetPoint(s.center, at, s.radius);
}
export function surfaceProjection(s: RaySurface, p: DiagramPoint) {
  if (s.kind === "arc") return arcPosition(directionOf(s.center, p), s.start, s.sweep);
  const {a, b} = s,
    dx = b.x - a.x,
    dy = b.y - a.y;
  return Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
}
export function surfacePath(s: RaySurface) {
  if (s.kind === "line") return "M" + xy(s.a) + "L" + xy(s.b);
  return "M" + xy(surfacePoint(s, s.start)) + rayArc(s.center, s.radius, s.start, s.sweep);
}
function unique<T extends {id: string}>(items: T[], name: string) {
  const byId = new Map(items.map((t) => [t.id, t]));
  if (byId.size !== items.length) throw new TypeError("Duplicate " + name + " identifier");
  return byId;
}
export function rayLayout(m: RayDiagramMark) {
  const nodes = unique(m.nodes, "ray node"),
    edges = unique(m.boundaries ?? [], "boundary");
  unique(m.rays, "ray");
  unique(m.media ?? [], "medium");
  unique(m.objects ?? [], "optical object");
  const fs = m.fontSize ?? 26;
  // A boundary can use a shared vertex which may itself lie on a different
  // boundary. Memoise both sets, rejecting circular dependencies.
  const coords = new Map<string, DiagramPoint>(),
    surfaces = new Map<string, RaySurface>();
  const visiting = new Set<string>();
  function point(ref: RayAnchor): DiagramPoint {
    if (typeof ref !== "string") return ref;
    const cached = coords.get(ref);
    if (cached) return cached;
    const n = nodes.get(ref);
    if (!n) throw new TypeError("Unknown ray node: " + ref);
    if (visiting.has(ref)) throw new TypeError("Circular ray attachment: " + ref);
    visiting.add(ref);
    let p: DiagramPoint;
    if ("on" in n) {
      const s = surface(n.on);
      if (s.kind === "line" && (n.at < 0 || n.at > 1)) throw new RangeError("Ray node must be on the line segment");
      if (s.kind === "arc" && s.sweep < 360 && degrees(n.at - s.start) > s.sweep + 1e-6)
        throw new RangeError("Ray node must be on the arc");
      p = surfacePoint(s, n.at);
    } else p = {x: n.x, y: n.y};
    visiting.delete(ref);
    coords.set(ref, p);
    return p;
  }
  function surface(id: string): RaySurface {
    const cached = surfaces.get(id);
    if (cached) return cached;
    const e = edges.get(id);
    if (!e) throw new TypeError("Unknown optical boundary: " + id);
    const s: RaySurface =
      e.kind === "line"
        ? {kind: e.kind, a: point(e.from), b: point(e.to)}
        : {kind: e.kind, center: point(e.center), radius: e.radius, start: e.start ?? 0, sweep: e.sweep ?? 360};
    if (s.kind === "line" && Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y) < 1e-7)
      throw new RangeError("Boundary endpoints must be different");
    surfaces.set(id, s);
    return s;
  }
  function normalAngle(id: string) {
    const n = nodes.get(id);
    if (!n) throw new TypeError("Unknown ray normal: " + id);
    if (n.normal?.angle !== undefined) return n.normal.angle;
    if (!("on" in n)) return 90;
    const s = surface(n.on);
    return s.kind === "line" ? directionOf(s.a, s.b) + 90 : n.at;
  }
  function heading(id: string, h: RayHeading): number {
    if (typeof h === "number") return h;
    if (typeof h === "string") return directionOf(point(id), point(h));
    if ("reverse" in h) return directionOf(point(h.reverse), point(id));
    return normalAngle(id) + (h.normal === 1 ? 0 : 180);
  }
  function anchor(a: RayGuideAnchor) {
    if (typeof a === "object" && "node" in a)
      return offsetPoint(point(a.node), heading(a.node, a.direction), a.distance);
    return point(a);
  }
  const boundaries = (m.boundaries ?? []).map((edge) => {
    const s = surface(edge.id);
    const mid = surfacePoint(s, s.kind === "line" ? 0.5 : s.start + s.sweep / 2);
    return {edge, s, mid, d: surfacePath(s)};
  });
  const positions = m.nodes.map((n) => {
    const p = point(n.id),
      angle = normalAngle(n.id);
    const normal = n.normal && {
      a: offsetPoint(p, angle, n.normal.forward ?? fs * 1.4),
      b: offsetPoint(p, angle, -(n.normal.backward ?? fs * 1.4)),
      angle,
    };
    return {node: n, p, normal, angle};
  });
  const rays = m.rays.map((ray) => {
    if (ray.heads && ray.heads.length !== ray.via.length - 1)
      throw new RangeError("Expected one arrowhead position per ray segment");
    const pts = ray.via.map(point);
    const legs = pts.slice(1).map((b, j) => {
      const a = pts[j],
        angle = directionOf(a, b),
        length = Math.hypot(b.x - a.x, b.y - a.y);
      const at = ray.heads?.[j] ?? 0.64;
      if (ray.via[j] === ray.via[j + 1]) throw new TypeError("A ray cannot repeat a vertex consecutively");
      return {a, b, angle, length, at, tip: between(a, b, at), mid: between(a, b)};
    });
    const d = "M" + pts.map(xy).join("L");
    return {ray, legs, d};
  });
  const angles = (m.angles ?? []).map((item) => {
    const center = point(item.at);
    const start = heading(item.at, item.from),
      end = heading(item.at, item.to);
    const sweep = degrees(end - start + 180) - 180;
    const a = offsetPoint(center, start, item.radius),
      b = offsetPoint(center, end, item.radius);
    const angle = start + sweep / 2;
    const mid = offsetPoint(center, angle, item.radius);
    const size = item.fontSize ?? fs;
    const label = offsetPoint(center, angle, item.radius + size * 0.66);
    label.x += item.dx ?? 0;
    label.y += item.dy ?? 0;
    const path =
      "M" +
      xy(a) +
      (item.square
        ? "L" + xy({x: a.x + b.x - center.x, y: a.y + b.y - center.y}) + "L" + xy(b)
        : rayArc(center, item.radius, start, sweep));
    return {item, center, mid, label, size, path, sweep, angle};
  });
  const media = (m.media ?? []).map((area) => {
    if ("polygon" in area) {
      const pts = area.polygon.map(point);
      const x = pts.reduce((t, p) => t + p.x, 0) / pts.length,
        y = pts.reduce((t, p) => t + p.y, 0) / pts.length;
      return {area, center: {x, y}, d: "M" + pts.map(xy).join("L") + "Z"};
    }
    const outer = surface(area.rim),
      inner = area.inner && surface(area.inner);
    if (outer.kind !== "arc" || (inner && inner.kind !== "arc"))
      throw new TypeError("A sector requires a circular boundary");
    const {center, radius: r} = outer;
    const start = area.start ?? outer.start,
      sweep = area.sweep ?? outer.sweep;
    const ring = "M" + xy(offsetPoint(center, start, r)) + rayArc(center, r, start, sweep);
    const close = inner
      ? "L" +
        xy(offsetPoint(inner.center, start + sweep, inner.radius)) +
        rayArc(inner.center, inner.radius, start + sweep, -sweep)
      : sweep < 360
        ? "L" + xy(center)
        : "";
    const location =
      sweep === 360 ? center : offsetPoint(center, start + sweep / 2, (r + (inner ? inner.radius : 0)) / 2);
    return {area, center: location, d: ring + close + "Z"};
  });
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  const objects = (m.objects ?? []).map((q) => {
    const node = typeof q.at === "string" ? nodes.get(q.at) : undefined;
    const edge = node && "on" in node ? surface(node.on) : undefined;
    const angle = edge?.kind === "line" ? directionOf(edge.a, edge.b) : node && "on" in node ? node.at - 90 : undefined;
    return rayObjectLayout(q, point, angle);
  });
  return {
    objects,
    positions,
    boundaries,
    rays,
    angles,
    media,
    guides,
    point,
    surface,
    normalAngle,
    heading,
    anchor,
    fs,
  };
}
