import { t } from "../../i18n/index.js";
import {coordinates} from "../coordinates.js";
import {numericExpression} from "../../workspace/numeric-expression.js";
import type {Frame, Vec} from "../types.js";
import type {MotionRequest} from "./solve.js";

type View = Pick<Frame, "width" | "height">;
export type Target = {
  goal: Partial<Vec>;
  request: MotionRequest;
};

/** Values in the UI are mathematical coordinates, even for artboards whose
 * top left is offset and whose y axis is inverted. No display rounding
 * enters the delta. An empty axis is intentionally unconstrained. */
export function targetForPoint(
  id: string,
  from: Vec,
  frame: Frame,
  view: View,
  raw: {x: string; y: string},
  drive?: string,
): Target | undefined {
  const goal: Partial<Vec> = {};
  for (const key of ["x", "y"] as const) {
    if (!raw[key].trim()) continue;
    const value = numericExpression(raw[key]);
    if (value === undefined) throw Error(t('{0}에 숫자나 계산식을 입력하세요.', key.toUpperCase()));
    goal[key] = value;
  }
  if (goal.x === undefined && goal.y === undefined) return;
  return targetForWorld(id, from, frame, view, goal, drive);
}

export function targetForWorld(
  id: string,
  from: Vec,
  frame: Frame,
  view: View,
  goal: Partial<Vec>,
  drive?: string,
): Target {
  const end = coordinates(frame, view).canvas({x: goal.x ?? 0, y: goal.y ?? 0});
  const delta = {x: goal.x == null ? 0 : end.x - from.x, y: goal.y == null ? 0 : end.y - from.y};
  if (!Number.isFinite(Math.hypot(delta.x, delta.y))) throw Error(t('좌표가 너무 큽니다.'));
  return {
    goal,
    request: {
      ids: [id],
      delta,
      frame,
      drive,
      coordinates: goal.x == null ? "y" : goal.y == null ? "x" : "xy",
    },
  };
}

/** Check the fully rendered result, not the solver's intermediate probe.
 * A least-squares projection is a suggestion and needs separate consent. */
export function reachedTarget(goal: Partial<Vec>, actual: Vec) {
  return (["x", "y"] as const).every((key) => {
    const want = goal[key];
    return want == null || Math.abs(actual[key] - want) <= 1.1e-6;
  });
}
