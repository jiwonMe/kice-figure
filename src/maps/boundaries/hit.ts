import type {ProjectedEdge} from "./network.js";

type Segment = {edge: ProjectedEdge; x: number; y: number; dx: number; dy: number; length2: number};
function distance2(s: Segment, x: number, y: number) {
  const u = x - s.x,
    v = y - s.y,
    t = s.length2 ? Math.max(0, Math.min(1, (u * s.dx + v * s.dy) / s.length2)) : 0;
  return (u - t * s.dx) ** 2 + (v - t * s.dy) ** 2;
}

/** A full world view contains thousands of thin shared borders. Use a single
 * pointer layer, looking up only the segments near the pointer. All paths come
 * from the same clipped M/L geographic projection used for printing. */
export function borderHitIndex(edges: ProjectedEdge[], width: number, height: number) {
  const count = 96,
    step = Math.max(width, height, 1) / count;
  const grid = new Map<number, Segment[]>();
  const cell = (value: number) => Math.max(0, Math.min(count - 1, Math.floor(value / step)));
  for (const edge of edges) {
    let x = 0,
      y = 0;
    for (const [, command, a, b] of edge.d.matchAll(/([ML])(-?[\d.]+(?:e[+-]?\d+)?),(-?[\d.]+(?:e[+-]?\d+)?)/gi)) {
      const xx = +a,
        yy = +b;
      if (command === "L") {
        const dx = xx - x,
          dy = yy - y,
          length2 = dx * dx + dy * dy;
        const s = {edge, x, y, dx, dy, length2};
        const r = cell(Math.max(x, xx)),
          bottom = cell(Math.max(y, yy));
        for (let j = cell(Math.min(y, yy)); j <= bottom; j++)
          for (let i = cell(Math.min(x, xx)); i <= r; i++) {
            const key = j * count + i;
            let bucket = grid.get(key);
            if (!bucket) grid.set(key, (bucket = []));
            bucket.push(s);
          }
      }
      x = xx;
      y = yy;
    }
  }
  return (x: number, y: number, radius: number) => {
    let best = radius ** 2,
      found: ProjectedEdge | undefined;
    const r = cell(x + radius),
      bottom = cell(y + radius);
    for (let j = cell(y - radius); j <= bottom; j++)
      for (let i = cell(x - radius); i <= r; i++)
        for (const segment of grid.get(j * count + i) ?? []) {
          const d = distance2(segment, x, y);
          if (d <= best) {
            best = d;
            found = segment.edge;
          }
        }
    return found;
  };
}
