import type {
  CellFamily,
  CellPoint,
  CrystalCellMark,
  CrystalSite,
  CrystalSection,
  CellDimension,
} from "./crystal-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {between} from "../graphics/diagram-vector.js";

export const cellAxes = ["a", "b", "c"] as const;
const corners: CellPoint[] = [];
for (const w of [0, 1]) for (const v of [0, 1]) for (const u of [0, 1]) corners.push([u, v, w]);
const edges: CellPoint[] = [],
  faces: CellPoint[] = [];
const body: CellPoint[] = [[0.5, 0.5, 0.5]];
for (const axis of [0, 1, 2]) {
  for (const corner of corners) {
    if (corner[axis] === 1) continue;
    const at: CellPoint = [...corner];
    at[axis] = 0.5;
    edges.push(at);
  }
  for (const side of [0, 1]) {
    const at: CellPoint = [0.5, 0.5, 0.5];
    at[axis] = side;
    faces.push(at);
  }
}
const families: Record<CellFamily, CellPoint[]> = {
  corners,
  edges,
  faces,
  body,
  bcc: [...corners, ...body],
  fcc: [...corners, ...faces],
  octahedral: [...edges, ...body],
};
export function cellPoints(site: CrystalSite): CellPoint[] {
  const pts = Array.isArray(site.at) ? site.at : families[site.at];
  return pts.map((q) => [...q]);
}
export function projectCell({a, b, c}: CrystalCellMark, [u, v, w]: CellPoint) {
  return {x: a.x * u + b.x * v + c.x * w, y: a.y * u + b.y * v + c.y * w};
}
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

/** Solve the screen displacement in a face, retaining its depth. Edge-on faces
 * use the longer axis so a collapsed projection is still editable. */
export function cellDelta({a, b}: CrystalCellMark, dx: number, dy: number) {
  const det = cross(a, b);
  const d = {x: dx, y: dy};
  if (Math.abs(det) > 0.0001) return [cross(d, b) / det, cross(a, d) / det];
  const len = (p: Point) => p.x * p.x + p.y * p.y;
  const along = (p: Point) => (p.x * dx + p.y * dy) / (len(p) || 1);
  return len(a) >= len(b) ? [along(a), 0] : [0, along(b)];
}
export const coordText = (p: Point) => p.x + "," + p.y;
function frameLines(m: CrystalCellMark) {
  const lines: {from: Point; to: Point; hidden: boolean; grid: boolean; d: string}[] = [];
  if (m.frame === "none") return lines;
  const flat = m.frame === "face";
  const [u, v] = cellDelta(m, m.c.x, m.c.y);
  const far = [Number(u < 0), Number(v < 0), 1];
  const values = m.grid ? [0, 0.5, 1] : [0, 1];
  for (const axis of flat ? [0, 1] : [0, 1, 2]) {
    const j = (axis + 1) % 3,
      k = (axis + 2) % 3;
    for (const s of values)
      for (const t of values) {
        const a: CellPoint = [0, 0, 0];
        a[j] = s;
        a[k] = t;
        if (flat && a[2]) continue;
        const from = projectCell(m, a);
        a[axis] = 1;
        const to = projectCell(m, a);
        const hidden = !flat && s === far[j] && t === far[k];
        const grid = s === 0.5 || t === 0.5;
        if (hidden && m.hidden === "omit") continue;
        lines.push({from, to, hidden, grid, d: "M" + coordText(from) + "L" + coordText(to)});
      }
  }
  return lines;
}
function diskProfile(q: CrystalSection, [a, b, c, d]: Point[]) {
  if (!q.disks) return "";
  if (q.points.length !== 4) throw Error("A disk section needs four corners");
  const {at, radius: r} = q.disks;
  // Cubic quarter ellipses in face coordinates remain tangent under shear.
  const pt = (u: number, v: number) => coordText(between(between(a, b, u), between(d, c, u), v));
  const sweep = (x: number, y: number, t: number, count: number, radius = r) => {
    const point = (theta: number, off = 0) =>
      pt(
        x + radius * (Math.cos(theta) - off * Math.sin(theta)),
        y + radius * (Math.sin(theta) + off * Math.cos(theta)),
      );
    let path = "M" + pt(x, y) + "L" + point(t);
    const step = Math.PI / 2,
      k = (4 / 3) * Math.tan(step / 4);
    for (let i = 0; i < count; i++, t += step)
      path += "C" + [point(t, k), point(t + step, -k), point(t + step)].join(" ");
    return path + "Z";
  };
  const cornerDisks = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]
    .map(([x, y], i) => sweep(x, y, (i * Math.PI) / 2, 1))
    .join("");
  const midpoints = [
    [0.5, 0],
    [1, 0.5],
    [0.5, 1],
    [0, 0.5],
  ].map(([x, y], i) => sweep(x, y, (i * Math.PI) / 2, 2));
  switch (at) {
    case "midpoints":
      return midpoints.join("");
    case "cornersAndMidpoints":
      return cornerDisks + midpoints.join("");
    case "cornersAndHorizontal":
      return cornerDisks + midpoints[0] + midpoints[2];
    case "cornersAndCenter":
      return cornerDisks + sweep(0.5, 0.5, 0, 4, q.disks.centerRadius);
    case "corners":
      return cornerDisks;
  }
}
export function siteVector(s: CrystalSite, index: number) {
  return (
    s.vectors?.[index] ??
    s.vector ?? {
      x: s.radius * (s.molecule === "pair" ? 0.45 : 1.08),
      y: s.radius * (s.molecule === "pair" ? 0.56 : 1.26),
    }
  );
}
export function cellMeasure(m: CrystalCellMark, d: CellDimension) {
  const a = projectCell(m, d.from),
    b = projectCell(m, d.to),
    dx = b.x - a.x,
    dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const normal = length ? {x: -dy / length, y: dx / length} : {x: 0, y: 1};
  const at = (p: Point, x: number) => ({x: p.x + normal.x * x, y: p.y + normal.y * x});
  const start = at(a, d.offset),
    end = at(b, d.offset),
    mid = between(start, end);
  const sign = d.offset >= 0 ? 1 : -1;
  const bars = [a, b].map((p) => [
    at(p, sign * Math.min(d.gap ?? 0, Math.abs(d.offset))),
    at(p, d.offset + sign * (d.extension ?? 7)),
  ]);
  const label = at({x: 0, y: 0}, sign * (d.label?.fontSize ?? m.fontSize ?? 26) * 0.62);
  return {start, end, mid, normal, length, bars, label};
}
export function crystalLayout(m: CrystalCellMark) {
  const fs = m.fontSize ?? 26,
    sw = m.strokeWidth ?? 1.15;
  const lines = frameLines(m);
  const sections = (m.sections ?? []).map((q) => {
    const points = q.points.map((t) => projectCell(m, t));
    const mid = {x: 0, y: 0};
    for (const p of points) {
      mid.x += p.x / points.length;
      mid.y += p.y / points.length;
    }
    const path = "M" + points.map(coordText).join("L") + (points.length > 2 ? "Z" : "");
    return {q, points, mid, path, disks: diskProfile(q, points)};
  });
  const sites = (m.sites ?? []).flatMap((site, i) =>
    cellPoints(site).map((at, j) => {
      const center = projectCell(m, at),
        vec = siteVector(site, j);
      const extent = site.molecule ? Math.hypot(vec.x, vec.y) : 0;
      const end = (t: number) => ({x: center.x + t * vec.x, y: center.y + t * vec.y});
      return {site, i, j, at, center, vec, start: end(-1), end: end(1), extent};
    }),
  );
  const dimensions = (m.dimensions ?? []).map((d) => cellMeasure(m, d));
  const labels = (m.labels ?? []).map((q) => projectCell(m, q.at));
  return {fs, sw, lines, sections, sites, dimensions, labels};
}
