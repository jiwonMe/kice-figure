import {delta} from "../../graphics/geometry-clip.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {maxArrows, maxSites, type ProfileSite, type TerrainProfileMark as Profile, type WindSpan} from "./types.js";
import {clamp, controlRatio, profileGeometry, round, type ProfileGeometry} from "./geometry.js";
import {nextSite} from "./edit.js";
import {profileTrack, windSpans} from "./flow.js";

/** Re-address a span using the left site of each of its two slopes.
 * An endpoint right on a joint belongs to the preceding slope. */
export function describeWind(
  points: ProfileSite[],
  a: {i: number; f: number},
  b: {i: number; f: number},
  gap?: number,
) {
  const i = a.i + (a.f === 1 ? 1 : 0);
  const last = b.i - (b.f === 0 ? 1 : 0);
  const start = a.f === 1 ? 0 : round(a.f),
    end = b.f === 0 ? 1 : round(b.f);
  if (i < 0 || last >= points.length - 1 || i > last || (i === last && start >= end)) return;
  const span: WindSpan = {start, end, ...(last !== i && {endSite: points[last].id}), ...(gap !== undefined && {gap})};
  return {i, span};
}

/** Place both ends on the old ruler before changing the number of sites.
 * This also handles arrows starting outside the interval being subdivided. */
function remapWind(m: Profile, g: ProfileGeometry, points: ProfileSite[], positions: number[]) {
  const track = profileTrack(g);
  const manual = new Set<number>();
  const mapped = points.map(() => [] as WindSpan[]);
  const locate = (d: number) => {
    let i = 0;
    while (i + 2 < positions.length && positions[i + 1] <= d) i++;
    return {i, f: clamp((d - positions[i]) / (positions[i + 1] - positions[i]))};
  };
  for (const [i, p] of m.points.slice(0, -1).entries()) {
    const lo = track.along(i, 0),
      hi = track.along(i, 1);
    if (hi <= positions[0] || lo >= positions[positions.length - 1]) continue;
    const first = locate(lo).i,
      last = locate(hi);
    if (p.arrows || (m.wind && first < last.i - (last.f === 0 ? 1 : 0))) {
      for (let k = first; k <= last.i - (last.f === 0 ? 1 : 0); k++) manual.add(k);
    }
    if (!m.wind && !p.arrows) continue;
    for (const a of windSpans(m, g, i)) {
      const j = a.endSite === undefined ? i : m.points.findIndex((s) => s.id === a.endSite);
      const addr = describeWind(points, locate(track.along(i, a.start)), locate(track.along(j, a.end)), a.gap);
      if (addr) mapped[addr.i].push(addr.span);
    }
  }
  if ([...manual].some((i) => mapped[i].length > maxArrows)) return;
  return points.map(({arrows, ...p}, i) => (manual.has(i) ? {...p, arrows: mapped[i]} : p));
}
export function splitSlope(m: Profile, i: number, t = 0.5): Profile {
  if (!(t > 0 && t < 1) || i < 0 || i >= m.points.length - 1 || m.points.length >= maxSites) return m;
  const g = profileGeometry(m),
    s = g.slopes[i];
  const {a, b} = s.segment;
  const {p, u, w, left, right} = s.segment.cut(t);
  const site = nextSite(m, p);
  if (!(site.at > m.points[i].at && site.at < m.points[i + 1].at)) return m;
  const cut = s.ruler.nearest(p).at;
  if (!(cut > 0 && cut < 1)) return m;
  const points = [...m.points];
  points.splice(
    i,
    2,
    {...points[i], outgoing: controlRatio(a, p, delta(u, a))},
    {...site, incoming: controlRatio(p, a, delta(left, p)), outgoing: controlRatio(p, b, delta(right, p))},
    {...points[i + 1], incoming: controlRatio(b, p, delta(w, b))},
  );
  const track = profileTrack(g);
  const positions = [0, ...g.slopes.map((_, k) => track.along(k, 1))];
  positions.splice(i + 1, 0, track.along(i, cut));
  const next = remapWind(m, g, points, positions);
  return next ? {...m, points: next} : m;
}

export function removeSites(m: Profile, ids: readonly string[]): Profile {
  const points = m.points.filter((p) => !ids.includes(p.id));
  if (points.length === m.points.length || points.length < 2) return m;
  const g = profileGeometry(m),
    track = profileTrack(g);
  const positions = m.points.flatMap((p, i) => (ids.includes(p.id) ? [] : [i ? track.along(i - 1, 1) : 0]));
  const next = remapWind(m, g, points, positions);
  if (!next) return m;
  const levels = m.levels?.map((l) => {
    if (l.site === undefined || !ids.includes(l.site)) return l;
    const {site, ...rest} = l;
    return {...rest, elevation: m.points.find((p) => p.id === site)!.elevation};
  });
  return {...m, points: next, ...(levels && {levels})};
}

/** Free placement between existing sites begins with an exact split.
 * Clicking beyond the endpoints extends the ridge in either direction. */
export function plantSite(m: Profile, q: Point, show = true): Profile {
  if (m.points.length >= maxSites) return m;
  const site = nextSite(m, q);
  if (m.points.some((p) => Math.abs(p.at - site.at) < 1e-8)) return m;
  const j = m.points.findIndex((p) => p.at > site.at);
  const label = show ? {label: {text: site.id}} : {};
  if (j <= 0) {
    const points = m.points.slice();
    points.splice(j === 0 ? 0 : points.length, 0, {...site, ...label});
    return {...m, points};
  }
  const s = profileGeometry(m).slopes[j - 1].segment;
  let lo = 0,
    hi = 1;
  for (let k = 0; k < 40; k++) {
    const t = (lo + hi) / 2;
    if (s.at(t).x < site.at * m.width) lo = t;
    else hi = t;
  }
  const next = splitSlope(m, j - 1, (lo + hi) / 2);
  if (next === m) return m;
  return {...next, points: next.points.map((p, i) => (i === j ? {...p, ...site, ...label} : p))};
}
