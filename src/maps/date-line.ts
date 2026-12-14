import type {MultiPolygon, Position} from "geojson";

type Cut = {index: number; first: number; last: number; side: number; start: number; end: number};
const seam = ([lon]: Position) => Math.abs(Math.abs(lon) - 180) < 1e-7;

// Atlas rings may be cut at ±180°. TopoJSON sometimes stores both sides
// as -180, so use the adjacent land vertices to identify the two sides.
// Match only one unbroken cut per ring and leave ambiguous shapes alone.
function cut(ring: Position[], index: number): Cut | undefined {
  const n = ring.length - 1;
  if (n < 3) return;
  let first = -1;
  for (let i = 0; i < n; i++) {
    if (!seam(ring[i]) || seam(ring[(i + n - 1) % n])) continue;
    if (first !== -1) return;
    first = i;
  }
  if (first === -1) return;
  let last = first;
  while (seam(ring[(last + 1) % n])) last = (last + 1) % n;
  if (last === first) return;
  const before = ring[(first + n - 1) % n][0],
    after = ring[(last + 1) % n][0];
  if (before * after <= 0 || Math.min(Math.abs(before), Math.abs(after)) < 90) return;
  return {index, first, last, side: Math.sign(before), start: ring[first][1], end: ring[last][1]};
}

// Return the genuine shore between the two ends of a cut, with the
// antimeridian edge and duplicate closing vertex removed.
function shore(ring: Position[], q: Cut) {
  return q.first > q.last ? ring.slice(q.last + 1, q.first) : ring.slice(q.last + 1, -1).concat(ring.slice(0, q.first));
}

/** Join paired dateline cuts within a single decoded feature. Holes and
 * independent islands are preserved. Do not mutate shared atlas arcs. */
export function rejoinDateLine(polygons: MultiPolygon["coordinates"], quantum = 1e-7) {
  const cuts: Cut[] = [];
  for (let i = 0; i < polygons.length; i++) {
    const ring = polygons[i][0];
    const found = ring && cut(ring, i);
    if (found) cuts.push(found);
  }
  const tolerance = Math.abs(quantum) + 1e-8;
  const pairs = cuts.map((a) =>
    cuts.filter(
      (b) => a.side !== b.side && Math.abs(a.start - b.end) <= tolerance && Math.abs(a.end - b.start) <= tolerance,
    ),
  );
  const skip = new Set<number>();
  const next = polygons.slice();
  for (let i = 0; i < cuts.length; i++) {
    if (pairs[i].length !== 1) continue;
    const a = cuts[i],
      b = pairs[i][0];
    if (a.index >= b.index || pairs[cuts.indexOf(b)].length !== 1) continue;
    const first = polygons[a.index],
      other = polygons[b.index];
    const line = shore(first[0], a);
    const fragment = shore(other[0], b);
    if (!line.length || !fragment.length) continue;
    const enter = [180 * a.side, (a.start + b.end) / 2],
      exit = [180 * b.side, (a.end + b.start) / 2];
    // Keep the original start where possible for reproducible simplification.
    const ring =
      a.first > 0 && a.first <= a.last
        ? first[0].slice(0, a.first).concat([enter], fragment, [exit], first[0].slice(a.last + 1, -1))
        : line.concat([enter], fragment, [exit]);
    ring.push(ring[0]);
    next[a.index] = [ring, ...first.slice(1), ...other.slice(1)];
    skip.add(b.index);
  }
  return skip.size ? next.filter((_, i) => !skip.has(i)) : polygons;
}
