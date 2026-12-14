import {length} from "../coordinates.js";
import type {Vec} from "../types.js";

/** Keep the pick radius in screen pixels. Construction order stays stable
 * even when the selected handle is raised above the others in the SVG. */
export function pointStack(points: Record<string, Vec>, at: Vec, zoom: number) {
  return Object.keys(points).filter((id) => length(at, points[id]) * zoom <= 11);
}

export function cyclePoint(ids: string[], current: string, direction = 1) {
  const index = ids.indexOf(current);
  return index < 0 || ids.length < 2 ? current : ids[(index + direction + ids.length) % ids.length];
}

/** Hit circles are wider than the glyphs. A visible centre wins even
 * when another point's hit circle covers it. Preserve the active target
 * at a tie, without making hidden construction points steal clicks. */
export function nearestPoint(
  points: Record<string, Vec>,
  at: Vec,
  zoom: number,
  initial: string,
  selected: string[],
  shown: (id: string) => boolean,
) {
  let best = initial;
  const score = (id: string) => length(points[id], at) * zoom - (selected.includes(id) ? 0.75 : 0);
  for (const id of pointStack(points, at, zoom)) {
    if (id !== best && score(id) + 0.01 < score(best) && shown(id)) best = id;
  }
  return best;
}
