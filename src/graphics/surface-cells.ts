import { t as tr } from "../i18n/index.js";
import type {DiagramPoint as Point} from "./diagram-types.js";
import {seeded} from "./seeded.js";

type Edge = [Point, Point];

/** Restrict a convex cell to the half-plane closer to site a than site b. */
function closer(poly: Point[], a: Point, b: Point) {
  const nx = b.x - a.x,
    ny = b.y - a.y;
  const mx = (a.x + b.x) * 0.5,
    my = (a.y + b.y) * 0.5;
  const distance = (p: Point) => (p.x - mx) * nx + (p.y - my) * ny;
  const result: Point[] = [];
  let p = poly.at(-1)!,
    d = distance(p);
  for (const q of poly) {
    const e = distance(q);
    if (d < 0 !== e < 0) {
      const t = d / (d - e);
      result.push({x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y)});
    }
    if (e < 0) result.push(q);
    p = q;
    d = e;
  }
  return result;
}

/** Finite, deterministic Voronoi edges. Retain the intersections with the
 * two visible rims so a surface fissure and its section meet exactly. */
export function surfaceCells(w: number, h: number, spacing: number, phase: number, jitter: number, seed: number) {
  const nx = Math.ceil(w / spacing) + 3,
    ny = Math.ceil(h / spacing) + 3;
  if (!Number.isSafeInteger(nx * ny) || nx * ny > 1200 || spacing <= 0)
    throw RangeError(tr('표면의 셀이 너무 많습니다. 간격을 넓혀 주세요.'));
  const rand = seeded(seed);
  const sites = Array.from({length: nx * ny}, (_, i) => ({
    x: phase + spacing * ((i % nx) - 1.5 + (rand() - 0.5) * 0.85 * jitter),
    y: spacing * (Math.floor(i / nx) - 0.85 + (rand() - 0.5) * 0.85 * jitter),
  }));
  return cellEdges(w, h, sites, spacing);
}

export function cellEdges(w: number, h: number, sites: Point[], spacing = Math.max(w, h)) {
  const rectangle = [
    {x: 0, y: 0},
    {x: w, y: 0},
    {x: w, y: h},
    {x: 0, y: h},
  ];
  const edges: Edge[] = [],
    front: number[] = [],
    side: number[] = [];
  const eps = spacing * 1e-7;
  for (const site of sites) {
    let cell = rectangle;
    for (const other of sites) {
      if (
        other === site ||
        (other.x === site.x && other.y === site.y) ||
        Math.abs(site.x - other.x) > spacing * 3 ||
        Math.abs(site.y - other.y) > spacing * 3
      )
        continue;
      cell = closer(cell, site, other);
      if (!cell.length) break;
    }
    for (let i = 0; i < cell.length; i++) {
      const a = cell[i],
        b = cell[(i + 1) % cell.length];
      if (Math.hypot(a.x - b.x, a.y - b.y) < eps) continue;
      if (a.y === 0 && b.y === 0) {
        if (a.x > eps && a.x < w - eps) front.push(a.x);
        continue;
      }
      if (a.x === w && b.x === w) {
        if (a.y > eps && a.y < h - eps) side.push(a.y);
        continue;
      }
      if ((a.x === 0 && b.x === 0) || (a.y === h && b.y === h)) continue;
      // Each interior edge occurs twice, with opposite orientation.
      if (a.x > b.x + eps || (Math.abs(a.x - b.x) < eps && a.y > b.y)) edges.push([a, b]);
    }
  }
  const sort = (ns: number[]) => ns.sort((a, b) => a - b);
  return {edges, front: sort(front), side: sort(side)};
}
