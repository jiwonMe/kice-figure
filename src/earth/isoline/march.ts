import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";

type Node = Point & {next: number[]};
export interface LevelPath {
  points: Point[];
  closed: boolean;
  depression: boolean;
}

/** March across sample cells, not filled pixel rectangles. Border crossings
 * end at the last real observations. Key crossings by their lattice edge
 * (not by rounded x,y) to preserve connectivity at exact sample values. */
export function levelPaths(grid: number[][], level: number, width: number, height: number): LevelPath[] {
  const nx = grid[0].length,
    ny = grid.length,
    dx = width / (nx - 1),
    dy = height / (ny - 1);
  const nodes = new Map<number, Node>();
  function vertex(key: number, x: number, y: number, a: number, b: number, vertical: boolean) {
    if (a >= level === b >= level) return;
    if (!nodes.has(key)) {
      const t = (level - a) / (b - a);
      nodes.set(key, {x: x + (vertical ? 0 : t), y: y + (vertical ? t : 0), next: []});
    }
    return key;
  }
  function edge(i: number, j: number) {
    nodes.get(i)!.next.push(j);
    nodes.get(j)!.next.push(i);
  }
  for (let y = 0; y < ny - 1; y++) {
    const r = grid[y],
      s = grid[y + 1];
    for (let x = 0; x < nx - 1; x++) {
      const a = r[x],
        b = r[x + 1],
        c = s[x + 1],
        d = s[x];
      const bits = +(a >= level) + 2 * +(b >= level) + 4 * +(c >= level) + 8 * +(d >= level);
      if (!bits || bits === 15) continue;
      const k = (y * nx + x) * 2;
      const cross = [
        vertex(k, x, y, a, b, false),
        vertex(k + 3, x + 1, y, b, c, true),
        vertex(k + 2 * nx, x, y + 1, d, c, false),
        vertex(k + 1, x, y, a, d, true),
      ].filter((p) => p !== undefined);
      if (cross.length === 2) edge(cross[0], cross[1]);
      else {
        // Alternating corners. The sign of the bilinear determinant
        // connects the correct pair even when the arithmetic mean lies
        // on the opposite side of the threshold.
        const det = (a - level) * (c - level) - (b - level) * (d - level);
        const turn = det > 0 || (!det && a >= level);
        edge(cross[0], cross[turn ? 1 : 3]);
        edge(cross[2], cross[turn ? 3 : 1]);
      }
    }
  }
  function downhill(points: Point[]) {
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length];
      area += a.x * b.y - a.y * b.x;
    }
    if (Math.abs(area) < 1e-14) return undefined; // a ridge collapsed onto an exact sample
    // Sample the inward directional derivative at a contour segment.
    // This also works when the polygon centroid lies outside a concave loop.
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length],
        u = (a.x + b.x) / 2,
        v = (a.y + b.y) / 2;
      const x = Math.min(nx - 2, Math.floor(u)),
        y = Math.min(ny - 2, Math.floor(v));
      const l = grid[y][x],
        r = grid[y][x + 1],
        ll = grid[y + 1][x],
        rr = grid[y + 1][x + 1];
      const gx = (r - l) * (1 - v + y) + (rr - ll) * (v - y);
      const gy = (ll - l) * (1 - u + x) + (rr - r) * (u - x);
      const dot = gy * (b.x - a.x) - gx * (b.y - a.y);
      if (Math.abs(dot) > 1e-10) return area * dot < 0;
    }
    return false;
  }
  const results: LevelPath[] = [];
  const visited = new Set<number>();
  const equal = (a: Point, b: Point) => Math.abs(a.x - b.x) < 1e-10 && Math.abs(a.y - b.y) < 1e-10;
  function walk(first: number) {
    if (visited.has(first)) return;
    let key: number | undefined = first,
      closed = false;
    const points: Point[] = [];
    while (key !== undefined && !visited.has(key)) {
      const v: Node = nodes.get(key)!;
      if (!points.length || !equal(points.at(-1)!, v)) points.push(v);
      visited.add(key);
      key = v.next.find((q) => !visited.has(q));
      if (key === undefined && v.next.includes(first) && points.length >= 3) closed = true;
    }
    if (closed && equal(points[0], points.at(-1)!)) points.pop();
    if (points.length < (closed ? 3 : 2)) return;
    const depression = closed && downhill(points);
    if (depression === undefined) return;
    results.push({
      closed,
      depression,
      points: points.map((p) => ({x: +(p.x * dx).toFixed(6), y: +(p.y * dy).toFixed(6)})),
    });
  }
  for (const [key, n] of nodes) if (n.next.length === 1) walk(key);
  for (const key of nodes.keys()) walk(key);
  return results;
}
