import { t } from "../../i18n/index.js";
import {withoutHold} from "./hold.js";
import {solveHeldMotion} from "./hold-solve.js";
import {computedReferences} from "../relations/geometry.js";
import {solvedSource} from "../relations/solve.js";
import {readSource} from "../source.js";
import {setFrame} from "../edit.js";
import type {Frame, MathDiagramMark, Vec} from "../types.js";
import {choice, inputWriter, keyOf, normalized, pointMotions, snapSliders} from "./inputs.js";
import {coupledInputs} from "./coupled.js";
import {circularTarget} from "./circular-target.js";
import {measure} from "./measure.js";
import {connectConstant, type Constant} from "./constants.js";
import {effectiveDrives, studyPoint} from "./study.js";
import {closestMotion} from "./least-squares.js";

export type MotionRequest = {
  ids: string[];
  delta: Vec;
  frame: Frame;
  drive?: string;
  /** A deliberate gesture on a point defined only by literal functions. */
  constant?: Constant | "discover";
  /** Explicit choices in a multi-point gesture, scoped to each point ID. */
  drives?: Record<string, string>;
  /** A nearby point on the selected guide. No effect outside its input. */
  seed?: {key: string; value: number};
  /** For numeric entry, an omitted coordinate is allowed to follow the construction. */
  coordinates?: "x" | "y" | "xy";
};
export type Response = {dsl: string; detail: string; error: number; distance: number; choose?: true};

export function solveMotion(m: MathDiagramMark, request: MotionRequest): Response {
  const {ids, delta, frame, drive} = request;
  if (request.constant && ids.length === 1) {
    // The drag may be faster than the background mobility check.
    // A choice between multiple coefficients always belongs to the author.
    const options =
      request.constant === "discover" ? (studyPoint(m, ids[0], frame)?.constants ?? []) : [request.constant];
    if (!options.length) throw Error(t('이 점은 식과 작도 조건으로 위치가 정해집니다.'));
    if (options.length > 1)
      return {
        dsl: m.dsl,
        detail: t("놓고 조절할 상수를 선택하세요"),
        choose: true,
        error: Math.hypot(delta.x, delta.y),
        distance: 0,
      };
    const item = options[0];
    const dsl = connectConstant(m.dsl, item);
    const result = solveMotion({...m, dsl}, {...request, constant: undefined, drive: "변수 " + item.variable});
    if (result.dsl === dsl) return {...result, dsl: m.dsl};
    return {...result, detail: t("{0}의 {1} → {2}", item.curve, item.text, result.detail.split(" ").at(-1))};
  }
  if (m.dsl.includes("---constraints---")) m = {...m, dsl: solvedSource(m.dsl)};
  const original = readSource(m.dsl);
  const s = original.frame ? original : readSource(setFrame(m.dsl, frame));
  const map = pointMotions(s, computedReferences(s));
  const list = ids.flatMap((id) => {
    let motion = map.get(id);
    if (!motion) return [];
    if (ids.length > 1) motion = withoutHold(motion);
    const preferred = ids.length === 1 ? drive : request.drives?.[id];
    // The default of an unprobed projection may have zero mobility. A
    // multi-point solve cannot detect that from the aggregate distance.
    if (ids.length > 1 && motion.drives.length > 1 && (!motion.local || preferred))
      motion = effectiveDrives(s, m, motion);
    const group = choice(motion, preferred);
    return group ? [{id, group}] : [];
  });
  if (ids.length === 1 && list[0]?.group.held) return solveHeldMotion(s, m, request, list[0].group);
  const {inputs, fields, expand} = coupledInputs(
    s,
    list.flatMap((q) => q.group.inputs),
  );
  if (!inputs.length) throw Error(t('이 점에는 조절할 수 있는 입력값이 없습니다.'));
  if (inputs.length > 24) throw Error(t('연동되는 값이 많습니다. 움직일 점을 나누어 선택하세요.'));
  const targets = list.map((q) => q.id);
  let evaluate = measure(s, m.width, targets, fields);
  const probe = (values: number[]) => evaluate(expand(values));
  const initial = inputs.map((v) => v.value);
  let at = probe(initial);
  if (!at) {
    evaluate = measure(s, m.width, targets, fields, true);
    at = probe(initial);
  }
  const select = (v: number[]) => {
    if (request.coordinates === "x") return v.filter((_, i) => i % 2 === 0);
    if (request.coordinates === "y") return v.filter((_, i) => i % 2 === 1);
    return v;
  };
  const direct =
    inputs.length === 1 && ids.length === 1 && (request.coordinates || inputs[0].relation)
      ? circularTarget(s, m.width, request, inputs[0])
      : undefined;
  const end = direct != null && at ? probe([direct]) : undefined;
  const result =
    direct != null && end && at
      ? {
          values: [direct],
          distance: Math.hypot(end[0] - at[0], end[1] - at[1]),
          error: Math.hypot(...select([end[0] - at[0] - delta.x, end[1] - at[1] - delta.y])),
          stationary: false,
        }
      : closestMotion(
          inputs,
          select(list.flatMap(() => [delta.x, delta.y])),
          (values) => {
            const point = at && values.every((v, i) => initial[i] === v) ? at : probe(values);
            return point && select(point);
          },
          !!request.coordinates,
          request.seed && ids.length === 1
            ? inputs.map((v) => (keyOf(v) === request.seed!.key ? request.seed!.value : v.value))
            : undefined,
        );
  let {values, error, distance} = result;
  if (at && !request.coordinates) {
    const snapped = snapSliders(inputs, values);
    if (snapped !== values) {
      const point = probe(snapped);
      if (!point) throw Error(t('이 간격에서는 해당 위치로 이동할 수 없습니다.'));
      values = snapped;
      const move = point.map((x, i) => x - at![i]);
      distance = Math.hypot(...move);
      error = Math.hypot(...move.map((x, i) => x - (i % 2 ? delta.y : delta.x)));
    }
  }
  // A drag may start before the hover probe returns. Only try a different
  // default when the current inputs have no effect in *any* direction.
  // Dragging perpendicular to a valid path must never reshape that path.
  if (!request.coordinates && result.stationary && distance < 0.001 && ids.length === 1) {
    const motion = withoutHold(map.get(ids[0])!);
    const first = motion.drives[0].name;
    if (motion.drives.length > 1 && (!drive || first === drive)) {
      const next = effectiveDrives(s, m, motion).drives[0];
      if (next && next.name !== first) return solveMotion(m, {...request, drive: next.name});
    }
  }
  const detail = inputs.flatMap((q, i) => {
    if (q.value === values[i]) return [];
    if (q.peer) return [(q.field === "x" ? "Δx " : "Δy ") + Number((values[i] - q.value).toFixed(4))];
    const key = q.title ?? (q.owner === "@" ? q.field : q.owner + "." + q.field);
    const value = normalized(q, values[i]);
    const digits = q.step && q.step < 0.0001 ? Math.min(16, 1 - Math.floor(Math.log10(q.step))) : 4;
    return [key + " " + Number(value.toFixed(digits))];
  });
  const dsl =
    distance < (request.coordinates ? 1e-7 : 0.001) ? m.dsl : solvedSource(inputWriter(s, fields)(expand(values)));
  return {
    dsl,
    distance,
    error,
    detail: detail.slice(0, 3).join(" · ") + (detail.length > 3 ? " +" + (detail.length - 3) : ""),
  };
}
