import { t } from "../../i18n/index.js";
import {bindings, hasRelations, numericPoints, relations} from "./spec.js";
import {parameter, rail, type Rail, type Positions} from "./locus.js";
import {isFree, type Source} from "../source.js";
import type {Input} from "../motion/inputs.js";

export type RelationAxis = {track: Rail; origin: string};

/** The chosen free endpoint has one scalar instead of two unrelated
 * coordinates. When a reference needs the engine or several conditions
 * meet, the geometric probe determines which directions actually work. */
export function relationControls(s: Source, known?: Positions) {
  const map = new Map<string, {sources: string[]; input?: Input}>();
  if (!hasRelations(s)) return map;
  const {groups, graph} = bindings(s, relations(s));
  const pts = numericPoints(s);
  if (known) for (const [id, p] of known) if (!pts.has(id)) pts.set(id, p);
  for (const [owner, rows] of groups) {
    const sources = graph.get(owner)!;
    const r = rows[0];
    if (!isFree(s.byId.get(owner)!) || rows.length !== 1 || r.ids.some((id) => !pts.has(id))) {
      map.set(owner, {sources});
      continue;
    }
    const track = rail(r, pts);
    const end = r.end!;
    const circle = "radius" in track;
    const angle = r.kind === "FixedAngle" || r.kind === "EqualAngle";
    const origin = r.ids[angle ? (end < 3 ? 1 : 4) : end ^ 1];
    const input: Input = {
      owner,
      field: circle ? "bearing" : "reach",
      value: parameter(track, pts.get(owner)!),
      title: circle ? t("{0} 중심 방향각", origin) : t(angle ? "{0} 길이" : "{0} 위치", origin + owner),
      ...(angle && {lo: 1e-7}),
      relation: {track, origin},
    };
    map.set(owner, {sources, input});
  }
  return map;
}
