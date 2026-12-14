import {readSource} from "../source.js";
import {setFrame} from "../edit.js";
import type {Frame, MathDiagramMark, Vec} from "../types.js";
import {choice, inputWriter, keyOf, pointMotions} from "./inputs.js";
import {measure} from "./measure.js";
import {effectiveDrives} from "./study.js";
import {closestMotion} from "./least-squares.js";

export type MotionRequest = {ids: string[]; delta: Vec; frame: Frame; drive?: string};
export type Response = {dsl: string; detail: string; error: number; distance: number};

export function solveMotion(m: MathDiagramMark, request: MotionRequest): Response {
  const {ids, delta, frame, drive} = request;
  const original = readSource(m.dsl);
  const s = original.frame ? original : readSource(setFrame(m.dsl, frame));
  const map = pointMotions(s);
  const list = ids.flatMap((id) => {
    const motion = map.get(id);
    const group = motion && choice(motion, drive);
    return group ? [{id, group}] : [];
  });
  const inputs = [...new Map(list.flatMap((q) => q.group.inputs).map((v) => [keyOf(v), v])).values()];
  if (!inputs.length) throw Error("이 점에는 조절할 수 있는 입력값이 없습니다.");
  if (inputs.length > 24) throw Error("연동되는 값이 많습니다. 움직일 점을 나누어 선택하세요.");
  let probe = measure(
    s,
    m.width,
    list.map((q) => q.id),
    inputs,
  );
  const initial = inputs.map((v) => v.value);
  const at = probe(initial);
  if (!at)
    probe = measure(
      s,
      m.width,
      list.map((q) => q.id),
      inputs,
      true,
    );
  const result = closestMotion(
    inputs,
    list.flatMap(() => [delta.x, delta.y]),
    (values) => (at && values.every((v, i) => initial[i] === v) ? at : probe(values)),
  );
  const {values, error, distance} = result;
  // A drag may start before the hover probe returns. Only try a different
  // default when the current inputs have no effect in *any* direction.
  // Dragging perpendicular to a valid path must never reshape that path.
  if (result.stationary && distance < 0.001 && ids.length === 1) {
    const motion = map.get(ids[0])!;
    const first = motion.drives[0].name;
    if (motion.drives.length > 1 && (!drive || first === drive)) {
      const next = effectiveDrives(s, m, motion).drives[0];
      if (next && next.name !== first) return solveMotion(m, {...request, drive: next.name});
    }
  }
  const detail = inputs.flatMap((q, i) => {
    if (q.value === values[i]) return [];
    if (q.peer) return [(q.field === "x" ? "Δx " : "Δy ") + Number((values[i] - q.value).toFixed(4))];
    const key = q.owner === "@" ? (q.title ?? q.field) : q.owner + "." + q.field;
    return [key + " " + Number(values[i].toFixed(4))];
  });
  const dsl = distance < 0.001 ? m.dsl : inputWriter(s, inputs)(values);
  return {
    dsl,
    distance,
    error,
    detail: detail.slice(0, 3).join(" · ") + (detail.length > 3 ? " +" + (detail.length - 3) : ""),
  };
}
