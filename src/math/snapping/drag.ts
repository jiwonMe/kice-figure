import {findSnap, type Boundary, type Snap} from "../../graphics/snap/pick.js";
import {length} from "../coordinates.js";
import {constrained} from "../manipulate.js";
import {choice, type Motions} from "../motion/inputs.js";
import {unit} from "../motion/local.js";
import type {Source} from "../source.js";
import type {Vec} from "../types.js";
import type {View} from "./boundaries.js";
import {affectedByDrag} from "./dependencies.js";
import {straightTravel, travelForPoint} from "./travel.js";

type Options = {touch?: boolean; shift?: boolean; previous?: Snap};
export type Catch = {id: string; snap: Snap; to: Vec};
export function dragSnaps(
  s: Source,
  v: View,
  z: number,
  targets: Boundary[],
  motions: Motions,
  ids: string[],
  drivers: ReadonlyMap<string, string>,
  id: string,
) {
  const motion = motions.get(id);
  const start = v.inspection.points[id];
  if (!motion || !start) return;
  const drive = choice(motion, drivers.get(id)) ?? motion.prospective;
  if (!drive || drive.inactive) return;
  const affected = affectedByDrag(s, motions, ids, drivers);
  const fixed = targets.filter((q) => !affected.has(q.id));
  const many = ids.length > 1;
  const travel = many ? undefined : travelForPoint(s, v, z, fixed, motion, drive);
  const direct = !many && !drive.support && ["division", "dilate", "turn", "path"].includes(motion.local ?? "");
  const span = Math.hypot(v.scene.width, v.scene.height) * 3;
  // Translate from the grabbed point, preserving cursor offset. A free
  // group can also meet the same target with a different selected corner.
  const keys =
    many &&
    ids.every((k) => {
      const m = motions.get(k);
      return m?.local === "free" && !choice(m, drivers.get(k))?.support;
    })
      ? [id, ...ids.filter((k) => k !== id)]
      : [id];
  return (from: Vec, p: Vec, options: Options = {}): Catch | undefined => {
    // Shift is the explicit angular/ratio increment for local controls.
    if (options.shift && (travel || direct)) return;
    let best: Catch | undefined;
    for (const key of keys) {
      const anchor = v.inspection.points[key];
      if (!anchor) continue;
      const q = direct ? p : {x: anchor.x + p.x - from.x, y: anchor.y + p.y - from.y};
      const goal = options.shift ? constrained(q, anchor, true, 0) : q;
      const axis = options.shift && unit(goal.x - anchor.x, goal.y - anchor.y);
      const rail = axis ? straightTravel(anchor, axis, span, true) : travel;
      const snap = findSnap(fixed, goal, z, {...options, travel: rail});
      if (!snap) continue;
      // Do not drag the point back to an endpoint of a short preview
      // trace after the pointer has already left that trace.
      if (rail && !direct && length(snap.at, goal) * z > 24 && !rail.target) continue;
      if (
        best &&
        ((best.snap.kind === "intersection" && snap.kind !== "intersection") ||
          ((best.snap.kind === "intersection") === (snap.kind === "intersection") &&
            best.snap.distance <= snap.distance))
      )
        continue;
      best = {id: key, snap, to: {x: p.x + snap.at.x - q.x, y: p.y + snap.at.y - q.y}};
    }
    return best;
  };
}
