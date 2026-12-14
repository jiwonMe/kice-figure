import type {Source} from "../source.js";
import type {MathInspection} from "../types.js";
import type {Motions} from "./inputs.js";
import {visibleCorners} from "./corners.js";

export type ControlDisplay = "auto" | "all" | "selection";
/** Printable dot size and editability are independent. Limit construction
 * details on a dense sheet, but never hide its only controls. */
export function automaticPoints(s: Source, ins: MathInspection, motions: Motions, z: number) {
  const points = Object.keys(ins.points).filter((id) => motions.has(id));
  const corners = visibleCorners(s, ins.points, z);
  const shown = new Set<string>();
  for (const id of points) {
    const note = s.notes.get(id)?.fields;
    if (note?.visible === "false" || note?.isGuide === "true") continue;
    const motion = motions.get(id)!;
    if (
      ins.labels[id] ||
      note?.label ||
      Number(note?.pointSize) > 0 ||
      (!motion.fixed && (note?.pointSize !== "0" || motion.primary || corners.has(id)))
    )
      shown.add(id);
  }
  if (![...shown].some((id) => !motions.get(id)!.fixed)) {
    for (const id of points) if (!motions.get(id)!.fixed) shown.add(id);
    // An unresolved function constant can also become a drive on demand.
    if (!shown.size) for (const id of points) shown.add(id);
  }
  return shown;
}
