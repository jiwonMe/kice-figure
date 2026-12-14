import {
  clamp,
  dragHeight,
  controlRatio,
  elevation,
  elevationAt,
  levelY,
  profileKnots,
  round,
  validHeight,
} from "./geometry.js";
import {maxLevels, type TerrainProfileMark as Profile, type ProfileSite, type ElevationLevel} from "./types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";

export const patchSite = (m: Profile, i: number, changes: Partial<ProfileSite>): Profile => ({
  ...m,
  points: m.points.map((p, j) => (j === i ? {...p, ...changes} : p)),
});

export function moveLevels(m: Profile, indices: number[], value: number): Profile {
  const guide = m.levels?.[indices[0]];
  if (!guide || !Number.isFinite(value)) return m;
  const selected = indices.map((i) => m.levels?.[i]);
  let delta = value - elevation(m, guide);
  for (const item of selected) {
    if (!item) continue;
    const h = elevation(m, item);
    delta = clamp(delta, (m.datum ?? 0) - h, m.ceiling - h);
  }
  const bound = (v: number) => clamp(round(v + delta), m.datum ?? 0, m.ceiling);
  const sites = new Set(selected.map((l) => l?.site));
  const levels = m.levels?.map((l) =>
    selected.includes(l) && l.elevation !== undefined ? {...l, elevation: bound(l.elevation)} : l,
  );
  return {...m, levels, points: m.points.map((p) => (sites.has(p.id) ? {...p, elevation: bound(p.elevation)} : p))};
}
export function addLevel(m: Profile, target: number | string): Profile {
  const levels = m.levels ?? [];
  if (levels.length >= maxLevels) return m;
  const id = typeof target === "string";
  if (id ? !m.points.some((p) => p.id === target) || levels.some((l) => l.site === target) : !validHeight(m, target))
    return m;
  const label = {text: "{고도}"};
  const level: ElevationLevel = id ? {site: target, label} : {elevation: target, label, reach: "last"};
  return {...m, levels: [...levels, level]};
}

/** Snap to a neighbour's elevation or an independent guide, skipping
 * any guides which follow the sites currently being dragged. */
export function snapHeight(m: Profile, ids: readonly string[], value: number, tolerance: number) {
  const fixed = m.points.filter((p) => !ids.includes(p.id)).map((p) => p.elevation);
  const pool = [
    m.datum ?? 0,
    m.ceiling,
    ...(m.levels ?? []).filter((l) => !l.site || !ids.includes(l.site)).map((l) => elevation(m, l)),
    ...fixed,
  ];
  let best = value;
  for (const h of pool) {
    const distance = Math.abs(levelY(m, value) - levelY(m, h));
    if (distance <= tolerance) {
      best = h;
      tolerance = distance;
    }
  }
  return best;
}
/** Translate in paper units. One shared feasible displacement preserves
 * spacing within a multi-selection, even for non-adjacent sites. */
export function moveSites(
  m: Profile,
  ids: readonly string[],
  dx: number,
  dy: number,
  opts: {shift?: boolean; snap?: number} = {},
): Profile {
  if (!ids.length || !Number.isFinite(dx) || !Number.isFinite(dy)) return m;
  const chosen = new Set(ids),
    datum = m.datum ?? 0;
  if (opts.shift) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  let u = dx / m.width,
    v = (-dy / m.height) * (m.ceiling - datum);
  const first = m.points.find((p) => p.id === ids[0]);
  if (first && dy && opts.snap) v = snapHeight(m, ids, dragHeight(m, first.elevation + v), opts.snap) - first.elevation;
  for (const [i, p] of m.points.entries()) {
    if (!chosen.has(p.id)) continue;
    const left = m.points[i - 1],
      right = m.points[i + 1];
    const k = Math.min(0.001, 0.5 / m.width);
    const lo = !left ? -p.at : chosen.has(left.id) ? -1 : Math.min(0, left.at + k - p.at);
    const hi = !right ? 1 - p.at : chosen.has(right.id) ? 1 : Math.max(0, right.at - k - p.at);
    u = clamp(u, lo, hi);
    v = clamp(v, datum - p.elevation, m.ceiling - p.elevation);
  }
  return {
    ...m,
    points: m.points.map((p) =>
      !chosen.has(p.id)
        ? p
        : {
            ...p,
            at: u ? clamp(round(p.at + u)) : p.at,
            elevation: v ? clamp(round(p.elevation + v), datum, m.ceiling) : p.elevation,
          },
    ),
  };
}
export function moveControl(m: Profile, i: number, key: "incoming" | "outgoing", q: Point, flat = false): Profile {
  const knots = profileKnots(m),
    a = knots[i],
    b = knots[key === "incoming" ? i - 1 : i + 1];
  if (!a || !b) return m;
  const v = {x: q.x - a.x, y: flat ? 0 : q.y - a.y};
  return patchSite(m, i, {[key]: controlRatio(a, b, v)});
}

/** Convert a local click to an editable station at the exact height.
 * Keep IDs independent of the visible names. */
export function nextSite(m: Profile, q: Point): ProfileSite {
  const taken = new Set(m.points.map((p) => p.id));
  let i = 0;
  const key = () => (i < 26 ? String.fromCharCode(i + 65) : "P" + (i + 1));
  while (taken.has(key())) i++;
  return {id: key(), at: clamp(round(q.x / m.width)), elevation: clamp(elevationAt(m, q.y), m.datum ?? 0, m.ceiling)};
}
