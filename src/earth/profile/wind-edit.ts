import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {clamp, profileGeometry, round} from "./geometry.js";
import {profileTrack, windSpans, flowGeometry, type Flow} from "./flow.js";
import {patchSite} from "./edit.js";
import {describeWind} from "./topology.js";
import {maxArrows, type TerrainProfileMark as Profile} from "./types.js";

export function clearWind(m: Profile, i: number, j: number): Profile {
  const spans = windSpans(m, profileGeometry(m), i);
  return patchSite(m, i, {arrows: spans.filter((_, index) => index !== j)});
}
export function automaticWind(m: Profile): Profile {
  return {...m, points: m.points.map(({arrows, ...p}) => p)};
}

/** Add a span in the widest unused section of a slope. Splitting a
 * full-length arrow is separate, so adding a new one can't cover it. */
export function addWind(m: Profile, i: number): Profile {
  if (i < 0 || i >= m.points.length - 1) return m;
  const g = profileGeometry(m),
    tr = profileTrack(g);
  const spans = m.wind ? windSpans(m, g, i) : (m.points[i].arrows ?? []);
  if (spans.length >= maxArrows) return m;
  const lo = tr.along(i, 0),
    hi = tr.along(i, 1);
  const flows = flowGeometry({...m, wind: m.wind ?? {direction: "right"}}, g)
    .filter((f) => f.to > lo && f.from < hi && (m.wind || m.points[f.i].arrows))
    .sort((a, b) => a.from - b.from);
  let x = lo,
    a = lo,
    b = lo;
  for (const f of [...flows, {from: hi, to: hi}]) {
    if (f.from - x > b - a) {
      a = x;
      b = f.from;
    }
    x = Math.max(x, f.to);
  }
  const pad = (b - a) * 0.18;
  if (b - a < (m.fontSize ?? 21) * 0.6) return m;
  const next = patchSite(m, i, {
    arrows: [...spans, {start: round((a + pad - lo) / (hi - lo)), end: round((b - pad - lo) / (hi - lo))}],
  });
  return m.wind
    ? next
    : {...next, wind: {direction: "right"}, points: next.points.map((p) => ({...p, arrows: p.arrows ?? []}))};
}

export type WindGrip = "start" | "end" | "gap" | "slide";
export function editWind(m: Profile, f: Flow, kind: WindGrip, q: Point): Profile {
  if (!m.wind) return m;
  const g = profileGeometry(m),
    tr = profileTrack(g);
  const current = windSpans(m, g, f.i).slice();
  const a = current[f.j];
  if (!a) return m;
  if (kind === "gap") {
    const n = f.mid.normal;
    const gap = Math.max(0, round(f.gap + (q.x - f.mid.x) * n.x + (q.y - f.mid.y) * n.y));
    current[f.j] = {...a, gap};
    return patchSite(m, f.i, {arrows: current});
  }
  const length = f.to - f.from;
  const min = Math.min(length, (m.fontSize ?? 21) * 0.54);
  let from = f.from,
    to = f.to;
  if (kind === "slide") {
    from = clamp(tr.nearest(q) - length / 2, 0, tr.length - length);
    to = from + length;
  } else if (kind === "start") from = clamp(tr.nearest(q), 0, to - min);
  else to = clamp(tr.nearest(q), from + min, tr.length);
  const updated = describeWind(m.points, tr.locate(from), tr.locate(to), a.gap);
  if (!updated) return m;
  const {i, span} = updated;
  if (i === f.i) {
    current[f.j] = span;
    return patchSite(m, i, {arrows: current});
  }
  const dest = windSpans(m, g, i);
  if (dest.length >= maxArrows) return m;
  current.splice(f.j, 1);
  return patchSite(patchSite(m, f.i, {arrows: current}), i, {arrows: [...dest, span]});
}

/** Replace only spans touched by the brush. Retrieve both endpoints
 * on one shared ruler so the gesture may cross any number of crests. */
export function paintWind(m: Profile, a: Point, b: Point) {
  const g = profileGeometry(m),
    track = profileTrack(g);
  const start = track.nearest(a),
    end = track.nearest(b);
  const lo = Math.min(start, end),
    hi = Math.max(start, end);
  const fs = m.fontSize ?? 21;
  if (hi - lo < fs * 0.38) return;
  const address = describeWind(m.points, track.locate(lo), track.locate(hi));
  if (!address) return;
  const wind = m.wind ?? {direction: start < end ? "right" : "left"};
  const {i, span} = address;
  const drop = new Map<number, Set<number>>();
  for (const flow of flowGeometry({...m, wind}, g)) {
    if (Math.min(flow.to, hi) - Math.max(flow.from, lo) <= 0) continue;
    if (!drop.has(flow.i)) drop.set(flow.i, new Set());
    drop.get(flow.i)!.add(flow.j);
  }
  const points = m.points.map((p, j) => {
    if (j === m.points.length - 1) return p;
    if (m.wind && j !== i && !drop.has(j) && !(lo < track.along(j, 1) && track.along(j, 0) < hi)) return p;
    const previous = m.wind ? windSpans(m, g, j) : (p.arrows ?? []);
    const arrows = previous.filter((_, k) => !drop.get(j)?.has(k));
    if (j === i) arrows.push(span);
    return {...p, arrows};
  });
  if (points[i].arrows!.length > maxArrows) return;
  const next = {...m, wind, points};
  const arrow = flowGeometry(next, g).sort((a, b) => a.from - b.from);
  const index = arrow.findIndex((f) => f.i === i && f.j === points[i].arrows!.length - 1);
  return {next, index, flow: arrow[index]};
}
