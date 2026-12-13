import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {ConductorShape, FrameSide, InductionLoopMark, LoopPose, LoopSide, LoopSite} from "./induction-types.js";
import {between, directionOf, offsetPoint} from "../../graphics/diagram-vector.js";
import {degrees, orbitArc, rad} from "../../earth/orbit-geometry.js";
import {ellipse, polygon, polyline, xy} from "../../graphics/projected.js";

export const frameAngles = {top: 90, right: 0, bottom: -90, left: 180} as const;
export const frameSides = ["top", "right", "bottom", "left"] as const;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (p: Point, a: Point, b: Point) => {
  const u = b.x - a.x,
    v = b.y - a.y;
  return clamp(((p.x - a.x) * u + (p.y - a.y) * v) / Math.max(0.000001, u * u + v * v));
};
function nearArc(p: Point, c: Point, start: number, sweep: number) {
  const t = degrees(directionOf(c, p) - start);
  return t <= sweep ? t / sweep : 360 - t < t - sweep ? 0 : 1;
}
interface Edge {
  name: LoopSide;
  point: (at: number) => Point;
  nearest: (p: Point) => number;
}
function conductor(shape: ConductorShape, pose: LoopPose) {
  const {x, y, angle = 0} = pose;
  const center = {x, y},
    edges: Edge[] = [];
  const co = Math.cos(angle * rad),
    si = Math.sin(angle * rad);
  const project = (a: number, b: number) => ({x: x + a * co + b * si, y: y - a * si + b * co});
  const invert = (dx: number, dy: number) => ({x: dx * co - dy * si, y: dx * si + dy * co});
  const radial = (radius: number, a: number) => offsetPoint(center, a + angle, radius);
  const arc = (r: number, a: number, s: number) => orbitArc({id: "", rx: r, cx: x, cy: y}, a + angle, s);
  function line(name: LoopSide, a: Point, b: Point) {
    edges.push({name, point: (t) => between(a, b, t), nearest: (p) => near(p, a, b)});
  }
  function circle(name: LoopSide, r: number, a: number, sweep: number) {
    edges.push({name, point: (t) => radial(r, a + t * sweep), nearest: (p) => nearArc(p, center, a + angle, sweep)});
  }
  function profile() {
    if (shape.kind === "ring") {
      circle("arc", shape.radius, 0, 360);
      return ellipse(center, shape.radius, shape.radius);
    }
    if (shape.kind === "sector") {
      const {radius: r, returnRadius: q = 0, sweep} = shape;
      if (sweep <= 0 || sweep >= 360) throw new RangeError("A sector requires a sweep between 0 and 360 degrees");
      const a = radial(r, 0),
        b = radial(r, sweep),
        c = radial(q, sweep),
        d = radial(q, 0);
      circle("arc", r, 0, sweep);
      if (q) circle("return", q, sweep, 360 - sweep);
      line("start", d, a);
      line("end", c, b);
      return "M" + xy(a) + arc(r, 0, sweep) + "L" + xy(c) + (q ? arc(q, sweep, 360 - sweep) : "") + "Z";
    }
    const {width: w, height: h, notch} = shape;
    const nw = project(-w / 2, -h / 2),
      ne = project(w / 2, -h / 2),
      se = project(w / 2, h / 2),
      sw = project(-w / 2, h / 2);
    line("top", nw, ne);
    line("left", nw, sw);
    line("bottom", sw, se);
    if (!notch) {
      line("right", ne, se);
      return polygon(nw, ne, se, sw);
    }
    const {top, bottom, depth} = notch;
    if (!(0 < top && top < bottom && bottom < 1 && 0 < depth && depth < 1))
      throw new RangeError("The notch must stay inside the frame");
    const br = between(ne, se, top),
      cr = between(ne, se, bottom);
    const bl = project((0.5 - depth) * w, (top - 0.5) * h),
      cl = project((0.5 - depth) * w, (bottom - 0.5) * h);
    line("stepTop", bl, br);
    line("stepBottom", cl, cr);
    line("inset", bl, cl);
    // Keep the visible two portions of the right side in one continuous 0..1 coordinate.
    const fraction = top / (top + 1 - bottom);
    edges.push({
      name: "right",
      point: (t) => (t <= fraction ? between(ne, br, t / fraction) : between(cr, se, (t - fraction) / (1 - fraction))),
      nearest: (q) => {
        const u = near(q, ne, br),
          v = near(q, cr, se);
        return dist(q, between(ne, br, u)) <= dist(q, between(cr, se, v))
          ? u * fraction
          : fraction + v * (1 - fraction);
      },
    });
    return polygon(nw, ne, br, bl, cl, cr, se, sw);
  }
  const outline = profile();
  function site({edge, at = 0.5}: LoopSite): Point {
    if (edge === "center") return center;
    const e = edges.find((e) => e.name === edge);
    if (!e) throw Error("Unknown conductor edge: " + edge);
    return e.point(at);
  }
  function nearest(p: Point, includeCenter = true) {
    let best = includeCenter ? dist(center, p) : Infinity;
    let result: LoopSite = {edge: "center"};
    for (const e of edges) {
      const t = e.nearest(p),
        v = dist(e.point(t), p);
      if (v < best) {
        best = v;
        result = {edge: e.name, at: t};
      }
    }
    return result;
  }
  function dimension(side: FrameSide, offset = 0) {
    if (shape.kind !== "frame") throw Error("Side dimensions require a rectangular conductor");
    const normal = angle + frameAngles[side];
    const a = site({edge: side, at: 0}),
      b = site({edge: side, at: 1});
    const start = offsetPoint(a, normal, offset),
      end = offsetPoint(b, normal, offset);
    const mid = between(start, end),
      length = dist(a, b);
    return {a, b, start, end, mid, normal, length, side};
  }
  const dimensions = (pose.dimensions ?? []).map((d) => ({...dimension(d.side, d.distance), spec: d}));
  const squares = (pose.squares ?? []).map((s) => {
    const a = site(s),
      axis = angle + (s.angle ?? 0),
      b = offsetPoint(a, axis, s.size),
      d = offsetPoint(a, axis + 90, s.size);
    return {a, d: polyline(b, offsetPoint(b, axis + 90, s.size), d), axis};
  });
  const marker = pose.marker && site(pose.marker),
    callout = pose.callout && site(pose.callout);
  function velocity() {
    const v = pose.velocity;
    if (!v) return;
    const anchor = v.site ? site(v.site) : (marker ?? center);
    const start = offsetPoint(anchor, v.angle, v.gap ?? 0),
      end = offsetPoint(start, v.angle, v.length);
    return {spec: v, anchor, start, end, mid: between(start, end)};
  }
  function rotation() {
    const r = pose.rotation;
    if (!r) return;
    if (!(Math.abs(r.sweep) > 0 && Math.abs(r.sweep) < 360))
      throw Error("Rotation arrow needs a nonzero sweep smaller than one turn");
    const at = (t: number) => offsetPoint(center, r.start + r.sweep * t, r.radius);
    return {
      spec: r,
      start: at(0),
      end: at(1),
      mid: at(0.5),
      d: "M" + xy(at(0)) + arc(r.radius, r.start - angle, r.sweep),
    };
  }
  function sensor() {
    if (shape.kind !== "frame" || !shape.sensor) return;
    const s = shape.sensor,
      delta = ((s.at ?? 0.5) - 0.5) * shape.width;
    const p = (u: number, v: number) => project(delta + s.width * u, -shape.height / 2 + s.height * v);
    return {
      spec: s,
      center: p(0, 0),
      d: polygon(p(-0.5, -0.5), p(0.5, -0.5), p(0.5, 0.5), p(-0.5, 0.5)),
      divider: polyline(p(0, -0.5), p(0, 0.5)),
      name: p(-0.25, 0),
      anchor: p(0.25, -0.5),
    };
  }
  return {
    pose,
    center,
    angle,
    outline,
    project,
    invert,
    radial,
    edges,
    site,
    nearest,
    dimension,
    dimensions,
    squares,
    marker,
    callout,
    velocity: velocity(),
    rotation: rotation(),
    sensor: sensor(),
  };
}
export function inductionLayout(m: InductionLoopMark) {
  if (!m.positions.length) throw Error("A conductor needs at least one position");
  if (m.coreWidth !== undefined && m.coreWidth >= (m.strokeWidth ?? 2.6)) throw Error("The core must fit the wire");
  if (new Set(m.positions.map((p) => p.id)).size !== m.positions.length) throw Error("Duplicate conductor position ID");
  return {positions: m.positions.map((p) => conductor(m.shape, p)), fs: m.fontSize ?? 26};
}
export type ConductorLayout = ReturnType<typeof conductor>;
