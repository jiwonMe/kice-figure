import type {DiagramPoint as Point} from "./diagram-types.js";
import {directionOf, offsetPoint} from "./diagram-vector.js";
import {degrees, orbitArc} from "../earth/orbit-geometry.js";

const eps = 1e-7;
export const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;
export const delta = (a: Point, b: Point) => ({x: a.x - b.x, y: a.y - b.y});
export const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
export function pointInside(p: Point, polygon: Point[]) {
  let inside = false;
  for (let j = polygon.length - 1, i = 0; i < polygon.length; j = i++) {
    const a = polygon[j],
      b = polygon[i];
    const q = delta(p, a),
      r = delta(b, a);
    if (Math.abs(cross(q, r)) < eps && dot(q, delta(p, b)) <= eps) return true;
    if (a.y > p.y !== b.y > p.y && p.x < a.x + (r.x * q.y) / r.y) inside = !inside;
  }
  return inside;
}

function intervals(points: number[], inside: (n: number) => boolean) {
  const sorted = points.sort((a, b) => a - b),
    result: [number, number][] = [];
  for (let j = 1; j < sorted.length; j++) {
    const a = sorted[j - 1],
      b = sorted[j];
    if (b - a < eps || !inside((a + b) / 2)) continue;
    const last = result.at(-1);
    if (last && a - last[1] < eps) last[1] = b;
    else result.push([a, b]);
  }
  return result;
}

/** Clip an oriented infinite line to the common area of arbitrary simple polygons. */
export function cutLine(center: Point, angle: number, polygons: Point[][], span?: number) {
  const axis = offsetPoint({x: 0, y: 0}, angle, 1);
  const cuts: number[] = [];
  for (const polygon of polygons)
    polygon.forEach((b, i) => {
      const a = polygon[(i + polygon.length - 1) % polygon.length];
      const d = delta(a, center),
        e = delta(b, a),
        den = cross(axis, e);
      if (Math.abs(den) < eps) return;
      const t = cross(d, axis) / den;
      if (t >= -eps && t <= 1 + eps) cuts.push(cross(d, e) / den);
    });
  if (span) cuts.push(-span / 2, span / 2);
  const point = (v: number) => offsetPoint(center, angle, v);
  return intervals(
    cuts,
    (v) => (!span || Math.abs(v) <= span / 2) && polygons.every((p) => pointInside(point(v), p)),
  ).map(([a, b]) => ({a: point(a), b: point(b), mid: point((a + b) / 2), length: b - a}));
}

/** Preserve arcs as SVG arcs. A clipped circle may have several disjoint visible pieces. */
export function cutCircle(center: Point, r: number, polygons: Point[][]) {
  const cuts = [0, 360];
  for (const polygon of polygons)
    polygon.forEach((b, i) => {
      const a = polygon[(i + polygon.length - 1) % polygon.length],
        u = delta(a, center),
        v = delta(b, a);
      const p = dot(v, v),
        q = dot(u, v),
        disc = q * q - p * (dot(u, u) - r * r);
      if (disc < 0 || p < eps) return;
      for (const n of [-1, 1]) {
        const t = (-q + n * Math.sqrt(disc)) / p;
        if (t >= -eps && t <= 1 + eps) cuts.push(degrees(directionOf(center, {x: a.x + t * v.x, y: a.y + t * v.y})));
      }
    });
  const point = (a: number) => offsetPoint(center, a, r);
  const visible = intervals(cuts, (t) => polygons.every((p) => pointInside(point(t), p)));
  if (visible.length > 1 && visible[0][0] === 0 && visible.at(-1)![1] === 360) {
    const head = visible.shift()!;
    visible.at(-1)![1] += head[1];
  }
  const o = {id: "", cx: center.x, cy: center.y, rx: r};
  return visible.map(([a, b]) => {
    const p = point(a),
      half = (b - a) / 2;
    return {
      start: a,
      sweep: b - a,
      mid: point(a + half),
      length: (r * (b - a) * Math.PI) / 180,
      d: "M" + [p.x, p.y] + orbitArc(o, a, half) + orbitArc(o, a + half, half),
    };
  });
}
