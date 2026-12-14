import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {crossing, type ProfileGeometry, type Slope} from "./geometry.js";
import {maxArrows, type TerrainProfileMark, type WindSpan} from "./types.js";

/** Airflow is measured along the slope. A gap follows its outward normal
 * so the on-page spacing stays even on steep faces and horizontal ground. */
export function windPoint(s: Slope, fraction: number, gap: number) {
  const q = s.ruler.at(fraction);
  const r = (q.angle * Math.PI) / 180;
  const normal = {x: Math.sin(r), y: -Math.cos(r)};
  return {x: q.x + normal.x * gap, y: q.y + normal.y * gap, normal};
}
export function windSpans(m: TerrainProfileMark, g: ProfileGeometry, i: number): WindSpan[] {
  const own = m.points[i].arrows;
  if (own) return own;
  const s = g.slopes[i],
    length = s.ruler.length;
  const fs = m.fontSize ?? 21;
  if (length < fs * 0.65) return [];
  const cuts = [0, 1];
  if (m.wind?.divide)
    for (const {y} of g.levels) {
      const q = crossing(s, y);
      if (q) cuts.push(s.ruler.nearest(q).at);
    }
  const usable = [0];
  const min = (fs * 0.72) / length;
  for (const q of cuts.sort((a, b) => a - b))
    if (usable.length < maxArrows && q - usable[usable.length - 1] >= min && q <= 1 - min) usable.push(q);
  usable.push(1);
  return usable.slice(1).map((end, j) => {
    const start = usable[j];
    const pad = Math.min((end - start) * 0.2, (fs * (m.wind?.divide ? 0.34 : 0.94)) / length);
    return {start: start + pad, end: end - pad};
  });
}
/** A span can cross a crest. Address its ends relative to the slopes,
 * so changes on one side never slide the other endpoint along the hill. */
export function profileTrack(g: ProfileGeometry) {
  const lengths = [0];
  for (const s of g.slopes) lengths.push(lengths[lengths.length - 1] + s.ruler.length);
  const along = (i: number, f: number) => lengths[i] + g.slopes[i].ruler.length * f;
  const locate = (distance: number) => {
    let lo = 0,
      hi = lengths.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (distance < lengths[mid]) hi = mid;
      else lo = mid;
    }
    const f = Math.min(1, Math.max(0, (distance - lengths[lo]) / g.slopes[lo].ruler.length));
    return {i: lo, f};
  };
  const at = (distance: number, gap = 0) => {
    const {i, f} = locate(distance);
    return windPoint(g.slopes[i], f, gap);
  };
  const nearest = (q: Point) => {
    let best = Infinity,
      d = 0;
    g.slopes.forEach((s, i) => {
      const p = s.ruler.nearest(q);
      if (p.distance < best) {
        best = p.distance;
        d = along(i, p.at);
      }
    });
    return d;
  };
  return {along, at, nearest, locate, length: lengths[lengths.length - 1]};
}
export function flowGeometry(m: TerrainProfileMark, g: ProfileGeometry) {
  const wind = m.wind;
  if (!wind) return [];
  const fs = m.fontSize ?? 21,
    reverse = wind.direction === "left";
  const track = profileTrack(g);
  return g.slopes.flatMap((_, i) =>
    windSpans(m, g, i).map((arrow, j) => {
      const {start, end, gap = wind.gap ?? fs * 0.48} = arrow;
      const last = arrow.endSite === undefined ? i : m.points.findIndex((q) => q.id === arrow.endSite);
      const from = track.along(i, start),
        to = track.along(last, end);
      const middle = (from + to) / 2;
      const length = to - from;
      const at = (d: number) => track.at(d, gap);
      const count = Math.max(4, Math.min(128, Math.ceil(length / 3)));
      const line: Point[] = Array.from({length: count + 1}, (_, k) => at(from + (length * k) / count));
      if (reverse) line.reverse();
      const head = Math.min(wind.headSize ?? fs * 0.48, length * 0.42);
      const tip = line[line.length - 1],
        tail = line[0];
      return {i, j, last, start, end, from, to, gap, head, tip, tail, line, mid: at(middle), middle};
    }),
  );
}
export type Flow = ReturnType<typeof flowGeometry>[number];
