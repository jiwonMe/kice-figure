import type {ApparatusUnit} from "../apparatus/apparatus-types.js";
import {apparatusPreset} from "../apparatus/apparatus-edit.js";
import type {GlassContainer} from "../apparatus/glass-types.js";
import {glassPreset} from "../apparatus/glass-edit.js";
import type {UTube} from "../apparatus/manometer-types.js";
import type {Picture} from "./picture.js";

// Preserve the library objects themselves. Their internal anchors, levels,
// grips and property editors must survive copying a single layer to a page.
const origin = {x: 0, y: 0, fontSize: 19, strokeWidth: 1.32};

export function unit(options: Omit<ApparatusUnit, "id">, id = options.kind + "1"): ApparatusUnit {
  return {...apparatusPreset(options.kind, id), ...options};
}
export function verticalCoil(x: number, y: number, turns: number) {
  return unit({kind: "solenoid", x, y, width: 112, height: 64, foreground: true, strokeWidth: 1.5,
    coil: {vertical: true, turns, depth: 10, startLead: 6, endLead: 6}}, "coil");
}
export function instrument(p: Picture, name: string, item: Omit<ApparatusUnit, "id">) {
  p.use({type: "apparatusScene", name, ...origin, units: [unit(item)]});
}
export function vessel(p: Picture, name: string, part: Omit<GlassContainer, "id">) {
  const v = glassPreset(part.kind, "V1", part.x, part.y);
  p.use({type: "glassware", name, ...origin, vessels: [{...v, ...part}]});
}
export function uTube(p: Picture, name: string, part: Omit<UTube, "id">) {
  p.use({type: "manometer", name, ...origin, tubes: [{id: "tube", ...part}]});
}
