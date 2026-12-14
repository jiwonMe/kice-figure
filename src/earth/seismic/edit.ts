import {directionOf} from "../../graphics/diagram-vector.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {SeismicMapMark as MapMark, SeismicSectionMark as Section, SeismicStation as Station} from "./types.js";
import {add, candidates, dot, length, section, study} from "./geometry.js";

export const round = (n: number) => +n.toFixed(6);
const positive = (n: number) => Math.max(1e-5, round(n));
function distanceTo(p: Point, s: Point, depth: number, scale: number) {
  return Math.max(1e-9, +Math.hypot(length(s, p) / scale, depth).toPrecision(15));
}

/** Inverse of the construction. Solve for all distances in one gesture.
 * For a third station leave the common focal depth unchanged, not the radii.
 * Crossing the baseline selects the other intersection without reordering stations.
 */
export function moveStudy(m: MapMark, point: Point, depth?: number): MapMark {
  const g = study(m);
  if (!g || !m.construction) return m;
  const stations = m.stations.map((s) =>
    g.stations.includes(s) ? {...s, distance: distanceTo(point, s, depth ?? g.depth ?? 0, m.kmScale)} : s,
  );
  let construction = m.construction;
  if (g.stations.length === 2) {
    const side = dot(add(point, g.pair.a, -1), g.pair.n);
    if (Math.abs(side) > 1e-6) construction = {...construction, side: side < 0 ? -1 : 1};
  }
  return {...m, stations, construction};
}
export function moveFoot(m: MapMark, point: Point) {
  const g = study(m);
  if (!g?.point || g.stations.length !== 2) return m;
  const along = dot(add(point, g.pair.foot, -1), g.pair.u);
  return moveStudy(m, add(g.point, g.pair.u, along));
}
export function moveStation(m: MapMark, s: Station, p: Point, hold = false): Station {
  const next = {...s, x: round(p.x), y: round(p.y)};
  const g = hold ? study(m) : undefined;
  if (g?.point && g.stations.includes(s)) next.distance = distanceTo(g.point, next, g.depth ?? 0, m.kmScale);
  return next;
}
export function rotateDistance(s: Station, p: Point, scale: number, shift = false, alt = false): Station {
  const d = length(s, p) / scale;
  return {
    ...s,
    distance: alt && s.distance ? s.distance : positive(shift ? Math.max(1, Math.round(d)) : d),
    bearing: d < 1e-5 ? s.bearing : round(directionOf(s, p)),
  };
}
export function moveCandidate(m: MapMark, index: number, p: Point, shift = false, alt = false) {
  const g = candidates(m),
    c = m.candidates;
  if (!g || !c) return c;
  const angle = directionOf(g.s, p) + index * 180;
  return {
    ...c,
    bearing: round((360 + (shift ? Math.round(angle / 15) * 15 : angle)) % 360),
    distance: alt ? c.distance : positive(length(g.s, p) / m.kmScale),
  };
}
export function moveSource(m: Section, p: Point, shift = false, alt = false): Section {
  const {station} = section(m);
  const dx = p.x - station.x,
    dy = Math.max(0, p.y);
  const angle = alt || Math.hypot(dx, dy) < 1e-5 ? m.angle : round((Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI);
  const direction = alt || Math.abs(dx) < 1e-5 ? m.direction : dx < 0 ? "left" : "right";
  const d = alt
    ? Math.max(
        0,
        (direction === "right" ? dx : -dx) * Math.cos((angle * Math.PI) / 180) + dy * Math.sin((angle * Math.PI) / 180),
      )
    : Math.hypot(dx, dy);
  return {...m, angle, direction, distance: shift ? m.distance : positive(d / m.kmScale)};
}
export function mirrorSection(m: Section): Section {
  const next = structuredClone(m);
  next.direction = m.direction === "right" ? "left" : "right";
  next.stationX = round(m.width - m.stationX);
  for (const q of [
    next.angleLabel,
    next.stationLabel,
    next.sourceLabel,
    next.groundLabel,
    next.depthLabel,
    next.measure?.label,
  ]) {
    if (q?.dx != null) q.dx = -q.dx;
  }
  return next;
}
export function removeStation(m: MapMark, id: string): MapMark {
  if (m.stations.length <= 1) return m;
  const next = {...m, stations: m.stations.filter((s) => s.id !== id)};
  if (next.candidates?.station === id) delete next.candidates;
  if (next.construction?.stations.includes(id)) delete next.construction;
  return next;
}
export function newStation(m: MapMark, at?: Point): Station {
  let id = "A";
  for (let i = 1; m.stations.some((s) => s.id === id); i++) id = String.fromCharCode(65 + i);
  const fs = m.fontSize ?? 21;
  let best = -Infinity;
  let pos = at;
  if (!pos) {
    // Farthest of the clear interior positions, even for an imported diagram.
    for (const u of [0.5, 0.27, 0.73, 0.15, 0.85])
      for (const v of [0.5, 0.25, 0.75]) {
        const p = {x: m.width * u, y: m.height * v};
        const d = Math.min(
          ...m.stations.map((s) => length(p, s)),
          ...m.stations
            .filter((s) => s.card)
            .map((s) => length(p, {x: s.x + s.card!.dx, y: s.y + s.card!.dy}) - s.card!.width / 2),
        );
        if (d > best) {
          best = d;
          pos = p;
        }
      }
  }
  return {id, label: {text: id, dy: -fs}, x: round(pos!.x), y: round(pos!.y)};
}
/** Let an author start a valid construction even with unknown or incompatible distances.
 * Preserve existing valid radii. Only reset them on explicit request. */
export function setStudy(m: MapMark, ids: string[], reset = false): MapMark {
  const ss = ids.map((id) => m.stations.find((s) => s.id === id)).filter((s): s is Station => !!s);
  if (ss.length < 2 || ss.length !== ids.length || new Set(ids).size !== ss.length) return m;
  const pair = ids.length === 2;
  const next = {
    ...m,
    construction: {
      stations: ids,
      label: {text: pair ? "C" : "X"},
      ...(pair ? {rays: true, baseline: true, foot: {text: "O"}} : {}),
    },
  };
  if (!reset && ss.every((s) => s.distance)) return next;
  const g = study(m);
  const center = ss.reduce((p, s) => add(p, s, 1 / ss.length), {x: 0, y: 0});
  const d = length(ss[0], ss[1]);
  const point =
    !reset && g?.point
      ? g.point
      : pair
        ? {x: center.x + 0.43 * (ss[1].y - ss[0].y), y: center.y - 0.43 * (ss[1].x - ss[0].x)}
        : center;
  const depth = pair ? 0 : (g?.depth ?? (0.25 * d) / m.kmScale);
  const stations = m.stations.map((s) =>
    ss.includes(s) ? {...s, distance: distanceTo(point, s, depth, m.kmScale)} : s,
  );
  return moveStudy({...next, stations}, point, depth);
}
