import type {Source} from "../source.js";
import type {Vec} from "../types.js";
import {toward} from "./local.js";

/** The printed point size is often zero at polygon corners. Find vertices
 * of visible strokes, excluding collinear seams and tiny right-angle ticks.
 * A construction-only point can still be reached through Ctrl/⌘. */
export function visibleCorners(s: Source, points: Record<string, Vec>, zoom: number) {
  const seen = new Map<string, Vec>();
  const corners = new Set<string>();
  function edge(id: string, other: string) {
    const a = points[id],
      b = points[other];
    if (!a || !b || zoom * Math.hypot(a.x - b.x, a.y - b.y) < 22) return;
    const v = toward(a, b);
    if (!v) return;
    const before = seen.get(id);
    if (!before) seen.set(id, v);
    else if (Math.abs(before.x * v.y - before.y * v.x) > 0.08) corners.add(id);
  }
  for (const q of s.rows) {
    if (!["Segment", "Vector", "Polygon"].includes(q.kind)) continue;
    const note = s.notes.get(q.id)?.fields;
    if (note?.visible === "false" || note?.isGuide === "true" || note?.lineWidth === "0") continue;
    const ids = q.positional[0]?.split(/\s*->\s*/);
    if (!ids?.length) continue;
    if (q.kind === "Polygon") ids.push(ids[0]);
    for (let i = 1; i < ids.length; i++) {
      edge(ids[i - 1], ids[i]);
      edge(ids[i], ids[i - 1]);
    }
  }
  return corners;
}
