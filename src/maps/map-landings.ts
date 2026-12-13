import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
type Ring = {
  points: Point[];
  area: number;
  x: number;
  y: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
  holes: Ring[];
};

// All map renderers emit projected, clipped M/L/Z rings. A landing must lie
// inside what was printed, even when the geographic centroid is off the crop.
function rings(path: string) {
  const list: Ring[] = [];
  for (const piece of path.split("Z")) {
    const points: Point[] = [];
    let x = Infinity,
      y = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const m of piece.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)) {
      const a = Number(m[1]),
        b = Number(m[2]);
      x = Math.min(x, a);
      y = Math.min(y, b);
      right = Math.max(right, a);
      bottom = Math.max(bottom, b);
      points.push({x: a, y: b});
    }
    if (points.length < 3) continue;
    let twice = 0,
      cx = 0,
      cy = 0;
    let a = points.at(-1)!;
    for (const b of points) {
      const cross = a.x * b.y - b.x * a.y;
      twice += cross;
      cx += (a.x + b.x) * cross;
      cy += (a.y + b.y) * cross;
      a = b;
    }
    if (Math.abs(twice) < 1e-5) continue;
    list.push({
      points,
      x,
      y,
      right,
      bottom,
      area: Math.abs(twice) * 0.5,
      cx: cx / (3 * twice),
      cy: cy / (3 * twice),
      holes: [],
    });
  }
  return list.sort((a, b) => b.area - a.area);
}

function inside(r: Ring, p: Point) {
  let odd = false,
    a = r.points.at(-1)!;
  for (const b of r.points) {
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
    a = b;
  }
  return odd;
}
function contains(a: Ring, b: Ring) {
  return a !== b && b.x >= a.x && b.right <= a.right && b.y >= a.y && b.bottom <= a.bottom && inside(a, b.points[0]);
}

/** Use a central interior point. On a crescent or a ring, a centroid may
 * be in the sea. Probe intervals cut by a small set of horizontal lines. */
function interior(r: Ring) {
  const center = {x: r.cx, y: r.cy};
  if (inside(r, center) && !r.holes.some((h) => inside(h, center))) return center;
  let score = -Infinity,
    best = r.points[0];
  for (let i = 0; i < 13; i++) {
    const y = r.y + ((r.bottom - r.y) * (i + 0.5)) / 13;
    const edges: number[] = [];
    for (const q of [r, ...r.holes]) {
      let a = q.points.at(-1)!;
      for (const b of q.points) {
        if (a.y > y !== b.y > y) edges.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
        a = b;
      }
    }
    edges.sort((a, b) => a - b);
    for (let k = 0; k + 1 < edges.length; k += 2) {
      const x = (edges[k] + edges[k + 1]) / 2;
      const weight =
        (edges[k + 1] - edges[k]) * (0.85 + 0.15 * Math.sin((Math.PI * (i + 0.5)) / 13)) -
        0.23 * Math.hypot(x - r.cx, y - r.cy);
      if (weight > score) {
        best = {x, y};
        score = weight;
      }
    }
  }
  return best;
}

// A map drag redraws the same local paths many times. Cache only the small
// array of anchors. Scale, clipping and simplification change the path key.
const recent = new Map<string, Point[]>();
export function landings(path: string) {
  const known = recent.get(path);
  if (known) return known;
  const sorted = rings(path),
    parts: Ring[] = [];
  for (const r of sorted) {
    if (parts.some((p) => contains(p, r) && !p.holes.some((h) => contains(h, r)))) continue;
    for (const h of sorted)
      if (h !== r && h.area < r.area && contains(r, h) && !r.holes.some((p) => contains(p, h))) r.holes.push(h);
    parts.push(r);
    if (parts.length === 6) break;
  }
  const points = parts.map(interior);
  if (recent.size >= 32) recent.delete(recent.keys().next().value!);
  recent.set(path, points);
  return points;
}
