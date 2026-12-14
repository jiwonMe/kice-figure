import type {TerrainProfileMark as Profile} from "../earth/profile/types.js";
import {profileGeometry, elevation} from "../earth/profile/geometry.js";
import {windSpans} from "../earth/profile/flow.js";
import {profilePart} from "../earth/profile/parts.js";

/** Resolve an automatically spaced wind arrow just before the first
 * targeted change. Only the touched slope switches to manual placement. */
export function resolveProfileWind(m: Profile, tail: string[], op: string) {
  if (
    !m.wind ||
    tail.length < 4 ||
    tail[0] !== "points" ||
    tail[2] !== "arrows" ||
    !/^\d+$/.test(tail[1]) ||
    !/^\d+$/.test(tail[3])
  )
    return;
  const i = Number(tail[1]),
    j = Number(tail[3]),
    point = m.points[i];
  if (!point || !m.points[i + 1]) return;
  const spans = point.arrows ?? windSpans(m, profileGeometry(m), i);
  if (!spans[j]) return;
  point.arrows = spans;
  if (op === "replace" && tail.length === 5 && tail[4] === "gap")
    spans[j].gap ??= m.wind.gap ?? (m.fontSize ?? 21) * 0.48;
}
export function profileSelection(m: Profile, key: string) {
  const q = profilePart(m, key);
  if (!q) return;
  if (q.kind === "wind") {
    const {i, j, last, start, end, gap} = q.arrow;
    return {
      part: q.kind,
      automatic: !m.points[i].arrows,
      fromSite: m.points[i].id,
      toSite: m.points[last + 1].id,
      start: +start.toFixed(6),
      end: +end.toFixed(6),
      endSite: m.points[i].arrows?.[j].endSite,
      gap: +gap.toFixed(4),
      direction: m.wind!.direction,
    };
  }
  if (q.kind === "level") {
    const l = m.levels![q.i];
    return {
      part: q.kind,
      elevation: elevation(m, l),
      site: l.site,
      elevationField: l.site
        ? "points/" + m.points.findIndex((p) => p.id === l.site) + "/elevation"
        : "levels/" + q.i + "/elevation",
    };
  }
  const p = m.points[q.i];
  if (p)
    return {
      part: q.kind,
      site: p.id,
      at: p.at,
      elevation: p.elevation,
      datum: m.datum ?? 0,
      ceiling: m.ceiling,
      ...(q.kind === "slope" && {adjacentSite: m.points[q.i + 1].id}),
    };
}
