import type {Source} from "../source.js";
import type {MathInspection} from "../types.js";
import type {Motions} from "./inputs.js";
import {functionConstants} from "./constants.js";
import {visibleCorners} from "./corners.js";

export type ControlDisplay = "auto" | "all" | "selection";
/** Printable dot size and editability are independent. Limit construction
 * details on a dense sheet, but never hide its only controls. */
export function automaticPoints(s: Source, ins: MathInspection, motions: Motions, z: number) {
  const points = Object.keys(ins.points).filter((id) => motions.has(id));
  const corners = visibleCorners(s, ins.points, z);
  const shown = new Set<string>();
  // An unlabeled midpoint controlled by a literal can be the only useful
  // handle on a function. It has no @let until the first real drag.
  const movable = (id: string) => !motions.get(id)!.fixed || functionConstants(s, id).length > 0;
  for (const id of points) {
    const note = s.notes.get(id)?.fields;
    if (note?.visible === "false" || note?.isGuide === "true") continue;
    const motion = motions.get(id)!;
    if (
      ins.labels[id] ||
      note?.label ||
      Number(note?.pointSize) > 0 ||
      (movable(id) && (note?.pointSize !== "0" || motion.primary || corners.has(id)))
    )
      shown.add(id);
  }
  if (![...shown].some(movable)) {
    for (const id of points) if (movable(id)) shown.add(id);
    // An unresolved function constant can also become a drive on demand.
    if (!shown.size) for (const id of points) shown.add(id);
  }
  return shown;
}
