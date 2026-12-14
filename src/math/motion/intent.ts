import {setFrame} from "../edit.js";
import {constrained, moveHandle, type Handle} from "../manipulate.js";
import {coordinates} from "../coordinates.js";
import type {Source} from "../source.js";
import type {Vec} from "../types.js";
import type {MotionRequest} from "./solve.js";
import {alongLocus} from "./locus.js";
import {choice, keyOf, type Motions} from "./inputs.js";
import {offsetAxis} from "./local.js";

/** Cheap exact inverses stay local. For linked inputs, an entire gesture
 * references the original frame, including when a preview is still pending. */
export function pointIntent(
  src: Source,
  motions: Motions,
  origin: Parameters<typeof moveHandle>[0],
  hit: Handle,
  ids: string[],
  drive: string | undefined,
  from: Vec,
  to: Vec,
  shift: boolean,
  step: number,
  zoom: number,
  preferences?: ReadonlyMap<string, string>,
): string | MotionRequest {
  const {points, frame, parameters} = origin.inspection;
  const q = src.byId.get(hit.id);
  const m = motions.get(hit.id);
  const path = q && src.byId.get(q.positional[0]);
  const samples = q && parameters?.[q.positional[0]];
  if (m && q && frame && hit.part === "point") {
    const selected = ids.filter((k) => points[k] && motions.has(k));
    const multiple =
      selected.length > 1 &&
      selected.some((k) => {
        const item = motions.get(k)!;
        return item.local !== "free" || choice(item, preferences?.get(k))?.support;
      });
    const missingAxis = m.local === "offset" && !offsetAxis(q, points);
    const missingCurve =
      m.local === "path" &&
      (!path ||
        (!["Line", "Segment", "Ray", "Vector", "Circle"].includes(path.kind) &&
          !(["Function", "FunctionGraph"].includes(path.kind) && +path.fields.xMax > +path.fields.xMin) &&
          !samples?.some(Boolean)));
    if (multiple || !m.local || choice(m, drive)?.support || missingAxis || missingCurve) {
      const c = coordinates(frame, origin.scene);
      const start = c.world(points[hit.id]);
      const target = constrained(
        {x: start.x + (to.x - from.x) / c.scale, y: start.y - (to.y - from.y) / c.scale},
        start,
        shift,
        step,
      );
      const delta = {x: (target.x - start.x) * c.scale, y: (start.y - target.y) * c.scale};
      const group = !multiple && (choice(m, drive) ?? m.prospective);
      const seed = group && group.locus ? alongLocus(group.locus, c.canvas(target)) : undefined;
      return {
        ids: multiple ? selected : [hit.id],
        drive: multiple ? undefined : drive,
        ...(!multiple && m.fixed && {constant: m.constants?.length === 1 ? m.constants[0] : ("discover" as const)}),
        ...(multiple &&
          preferences?.size && {
            drives: Object.fromEntries(selected.filter((k) => preferences.has(k)).map((k) => [k, preferences.get(k)!])),
          }),
        frame,
        delta,
        ...(group && seed !== undefined && {seed: {key: keyOf(group.inputs[0]), value: seed}}),
      };
    }
  }
  const next = moveHandle(origin, hit, ids, from, to, shift, step, zoom);
  return next !== origin.dsl && frame && !src.frame ? setFrame(next, frame) : next;
}
