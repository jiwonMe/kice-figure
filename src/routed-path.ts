import type {DiagramPoint as Point} from "./diagram-types.js";
import {between} from "./diagram-vector.js";
import {polyline, xy} from "./projected.js";
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const eps = 1e-7;
export type RoutedPath = {
  length: number;
  stops: number[];
  circle?: {center: Point; angle: number; sweep: number; radius: number};
  point: (along: number) => Point;
  path: (start: number, end: number) => string;
};

/** All distances here are measured along the path, including its bends. */
export function lineRoute(vertices: Point[]): RoutedPath {
  const points: Point[] = [vertices[0]],
    stops = [0];
  let length = 0;
  for (const q of vertices.slice(1)) {
    const d = distance(points.at(-1)!, q);
    if (d > eps) {
      length += d;
      stops.push(length);
      points.push(q);
    }
  }
  function point(along: number) {
    if (along <= 0) return points[0];
    for (let i = 1; i < stops.length; i++) {
      if (along <= stops[i])
        return between(points[i - 1], points[i], (along - stops[i - 1]) / (stops[i] - stops[i - 1]));
    }
    return points.at(-1)!;
  }
  function path(a: number, b: number) {
    const inside = points.filter((_, i) => stops[i] > a + eps && stops[i] < b - eps);
    return polyline(point(a), ...inside, point(b));
  }
  return {point, path, length, stops};
}

/** Orthogonal elbows with exact circular corners. Distances and segment labels
 * use the visible curve rather than the original sharp polyline. */
export function elbowRoute(vertices: Point[], radius = 0): RoutedPath {
  if (!radius) return lineRoute(vertices);
  const pts = vertices.filter((p, i) => !i || distance(p, vertices[i - 1]) > eps);
  if (pts.length < 3) return lineRoute(pts);
  const parts: {start: number; end: number; at: (t: number) => Point; command: (t: number) => string}[] = [];
  const stops = [0];
  let length = 0;
  function add(d: number, at: (t: number) => Point, cmd: string) {
    if (d <= eps) return;
    parts.push({start: length, end: length + d, at, command: (t) => cmd + xy(at(t))});
    length += d;
  }
  function straight(a: Point, b: Point) {
    add(distance(a, b), (t) => between(a, b, t), "L");
  }
  let cursor = pts[0];
  for (let i = 1; i + 1 < pts.length; i++) {
    const a = pts[i - 1],
      p = pts[i],
      b = pts[i + 1];
    const u = distance(a, p),
      v = distance(b, p),
      r = Math.min(radius, u * 0.5, v * 0.5);
    const turn = (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x);
    if (Math.abs(turn) < eps || r <= eps) {
      straight(cursor, p);
      cursor = p;
      stops.push(length);
      continue;
    }
    const enter = between(p, a, r / u),
      leave = between(p, b, r / v);
    const cx = enter.x + leave.x - p.x,
      cy = enter.y + leave.y - p.y;
    const theta = Math.atan2(enter.y - cy, enter.x - cx),
      sweep = (Math.sign(turn) * Math.PI) / 2;
    straight(cursor, enter);
    stops.push(length + (Math.PI * r) / 4);
    add(
      (Math.PI * r) / 2,
      (t) =>
        t <= 0
          ? enter
          : t >= 1
            ? leave
            : {x: cx + r * Math.cos(theta + t * sweep), y: cy + r * Math.sin(theta + t * sweep)},
      "A" + [r, r, 0, 0, Number(turn > 0)] + ",",
    );
    cursor = leave;
  }
  straight(cursor, pts.at(-1)!);
  stops.push(length);
  const point = (s: number) => {
    if (s <= 0) return pts[0];
    const item = parts.find((p) => s <= p.end);
    return item ? item.at((s - item.start) / (item.end - item.start)) : pts.at(-1)!;
  };
  const path = (a: number, b: number) => {
    let d = "M" + xy(point(a));
    for (const p of parts)
      if (p.end > a + eps && p.start < b - eps) d += p.command(clamp((b - p.start) / (p.end - p.start), 0, 1));
    return d;
  };
  return {length, point, path, stops};
}

/** Positive sagitta bends a rightward line downwards in SVG coordinates. */
export function arcRoute(a: Point, b: Point, bend: number): RoutedPath {
  const chord = distance(a, b);
  if (chord < eps || Math.abs(bend) < eps) return lineRoute([a, b]);
  const mid = between(a, b),
    nx = (a.y - b.y) / chord,
    ny = (b.x - a.x) / chord;
  const offset = bend / 2 - (chord * chord) / (8 * bend);
  const center = {x: mid.x + nx * offset, y: mid.y + ny * offset};
  const angle = Math.atan2(a.y - center.y, a.x - center.x);
  const sweep = -4 * Math.atan2(2 * bend, chord),
    radius = Math.abs(bend - offset),
    length = Math.abs(sweep * radius);
  const point = (along: number) => {
    if (along <= 0) return a;
    if (along >= length) return b;
    const t = angle + (sweep * along) / length;
    return {x: center.x + radius * Math.cos(t), y: center.y + radius * Math.sin(t)};
  };
  const path = (a: number, b: number) => {
    const large = (Math.abs(sweep) * (b - a)) / length > Math.PI;
    return "M" + xy(point(a)) + "A" + [radius, radius, 0, +large, +(sweep > 0), xy(point(b))];
  };
  return {length, stops: [0, length], point, path, circle: {center, angle, sweep, radius}};
}

/** Clip at the first boundary crossing, even when the route turns back later. */
export function leaveShape(route: RoutedPath, contains: (p: Point) => boolean, reverse = false) {
  const {length, point, stops} = route;
  const at = (d: number) => point(reverse ? length - d : d);
  if (!contains(at(0))) return 0;
  const cuts = reverse ? stops.map((v) => length - v).reverse() : stops;
  let lo = 0;
  for (let j = 1; j < cuts.length; j++) {
    const start = cuts[j - 1],
      n = stops.length === 2 ? 16 : 1;
    for (let i = 1; i <= n; i++) {
      let hi = start + ((cuts[j] - start) * i) / n;
      if (!contains(at(hi))) {
        for (let k = 0; k < 32; k++) {
          const mid = (lo + hi) / 2;
          if (contains(at(mid))) lo = mid;
          else hi = mid;
        }
        return (lo + hi) / 2;
      }
      lo = hi;
    }
  }
  return length;
}

export function visibleRoute(route: RoutedPath, start: number, end: number) {
  const {point, path} = route;
  if (end <= start + eps) start = end = clamp((start + end) / 2, 0, route.length);
  const length = end - start;
  const joints = route.stops.filter((s) => s > start + eps && s < end - eps);
  function at(t: number, segment?: "first" | "last") {
    const a = segment === "last" ? (joints.at(-1) ?? start) : start,
      b = segment === "first" ? (joints[0] ?? end) : end;
    return point(a + clamp(t, 0, 1) * (b - a));
  }
  const a = point(start),
    b = point(end);
  return {
    a,
    b,
    at,
    length,
    mid: at(0.5),
    start,
    end,
    d: length > eps ? path(start, end) : "",
    joints: joints.map(point),
  };
}

/** Closest visible arc-length fraction. Check each bend and bracket curved parts. */
export function projectRoute(path: ReturnType<typeof visibleRoute>, p: Point) {
  if (!path.length) return 0;
  const dist = (v: number) => distance(path.at(v), p);
  let t = 0,
    d = dist(0);
  for (let i = 1; i <= 48; i++) {
    const a = dist(i / 48);
    if (a < d) {
      t = i / 48;
      d = a;
    }
  }
  let lo = Math.max(0, t - 1 / 48),
    hi = Math.min(1, t + 1 / 48);
  for (let i = 0; i < 28; i++) {
    const a = (lo * 2 + hi) / 3,
      b = (hi * 2 + lo) / 3;
    if (dist(a) < dist(b)) hi = b;
    else lo = a;
  }
  return +(dist(t) < dist((lo + hi) / 2) ? t : (lo + hi) / 2).toFixed(5);
}

/** Reserve straight shoulders for the arrowheads and leave the ports fixed. */
export function waveRoute(a: Point, b: Point, amplitude: number, cycles: number, startPad: number, endPad: number) {
  const length = distance(a, b);
  if (!length) return {route: lineRoute([a, b]), crest: a};
  const nx = (a.y - b.y) / length,
    ny = (b.x - a.x) / length;
  const start = Math.min(startPad, length * 0.35),
    end = length - Math.min(endPad, length * 0.35);
  const n = Math.min(256, Math.max(1, cycles)) * 24;
  const samples = Array.from({length: n + 1}, (_, i) => {
    const t = i / n,
      p = between(a, b, (start + (end - start) * t) / length),
      r = amplitude * Math.sin(t * cycles * 2 * Math.PI);
    return {x: p.x + r * nx, y: p.y + r * ny};
  });
  return {route: lineRoute([a, ...samples, b]), crest: samples[6]};
}
