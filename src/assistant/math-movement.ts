import { t } from "../i18n/index.js";
import type {Positions} from "../math/relations/locus.js";
import type {Frame, MathDiagramMark, MathInspection, MathScene, Vec} from "../math/types.js";
import {readSource} from "../math/source.js";
import {choice, pointMotions, type Motion} from "../math/motion/inputs.js";
import {heldPoints, setHold} from "../math/motion/hold.js";
import {coordinates} from "../math/coordinates.js";
import {reachedTarget, targetForWorld} from "../math/motion/target.js";
import type {MotionRequest} from "../math/motion/solve.js";
import {check, entries, list, number} from "./math-contract.js";

type Move = {id: string; goal: Partial<Vec>; relative: boolean};
export type MathOperation = {verify: string[]; move?: Move};
const validId = /^[a-zA-Z_]\w*$/;
export function editHolds(dsl: string, raw: unknown, positions?: Positions) {
  for (const [id, pinned] of entries(raw)) {
    const s = readSource(dsl);
    dsl = setHold(s, pointMotions(s, positions), id, pinned === null ? undefined : list(pinned));
  }
  return dsl;
}
export function movement(hold: unknown, move: unknown): MathOperation | undefined {
  const verify = entries(hold)
    .filter(([, v]) => v !== null)
    .map(([id]) => id);
  if (move === undefined) return verify.length ? {verify} : undefined;
  const points = entries(move);
  if (points.length !== 1) throw Error(t('move에는 옮길 점 하나를 지정하세요. 여러 점은 순서대로 수정하세요.'));
  const [id, axes] = points[0];
  if (!validId.test(id)) throw Error(t('옮길 점의 ID를 확인하세요.'));
  check(axes, ["x", "y", "dx", "dy"], t('점 이동'));
  const relative = axes.dx !== undefined || axes.dy !== undefined;
  if (relative && (axes.x !== undefined || axes.y !== undefined))
    throw Error(t('목표 좌표(x, y)와 이동량(dx, dy) 중 한 가지로 입력하세요.'));
  const goal: Partial<Vec> = {};
  for (const axis of ["x", "y"] as const) {
    const value = axes[relative ? "d" + axis : axis];
    if (value !== undefined) goal[axis] = number(value);
  }
  if (!Object.keys(goal).length) throw Error(t('옮길 점의 좌표나 이동량을 하나 이상 지정하세요.'));
  return {verify, move: {id, goal, relative}};
}

type Output = {dsl: string; inspection: MathInspection; scene: Pick<MathScene, "width" | "height">};
type Host = {
  inspect: (mark: MathDiagramMark, edit?: MotionRequest) => Promise<Output>;
  study: (mark: MathDiagramMark, frame: Frame, id: string) => Promise<Motion | undefined>;
};

/** The editor supplies a worker. Never trust point coordinates, target drives
 * or a claim of feasibility from the model. Keep the entire patch atomic. */
export async function resolveMovement(
  mark: MathDiagramMark,
  {verify, move}: MathOperation,
  host: Host,
  preferred?: string,
) {
  const start = await host.inspect(mark);
  const frame = start.inspection.frame;
  if (!frame) throw Error(t('이 도판에서 점을 옮기려면 먼저 작도 범위를 지정하세요.'));
  const before = {...mark, dsl: start.dsl};
  const source = readSource(before.dsl);
  const ids = new Set(verify);
  if (move) ids.add(move.id);
  let drive: string | undefined;
  let held: string[] | undefined;
  for (const id of ids) {
    if (!source.byId.has(id) || !start.inspection.points[id]) throw Error(t('{0} 점의 위치를 확인할 수 없습니다.', id));
    const motion = await host.study(before, frame, id);
    if (!motion) throw Error(t('{0} 점의 이동 범위를 확인할 수 없습니다.', id));
    if (motion.local === "space") throw Error(t('공간점은 연결값에서 좌표를 지정하세요.'));
    const chosen = choice(motion, id === move?.id && !verify.includes(id) ? preferred : undefined);
    const expected = heldPoints(source, id);
    if ((verify.includes(id) || (expected && !preferred)) && !chosen?.held)
      throw Error(t('{0}에 저장한 고정 조건을 확인하세요.', id));
    if (!chosen || chosen.inactive)
      throw Error(t('{0}는 현재 조건으로 옮길 수 없습니다. 고정할 점이나 이동 기준을 바꿔 주세요.', id));
    if (id === move?.id) {
      drive = chosen.name;
      held = chosen.held;
    }
  }
  if (!move) return before.dsl;
  const {id, relative} = move;
  const p = start.inspection.points[id];
  const view = coordinates(frame, start.scene);
  const at = view.world(p);
  const goal = {...move.goal};
  if (relative) for (const k of ["x", "y"] as const) if (goal[k] !== undefined) goal[k] += at[k];
  if (reachedTarget(goal, at)) return before.dsl;
  const {request} = targetForWorld(id, p, frame, start.scene, goal, drive);
  const result = await host.inspect(before, request);
  const after = result.inspection;
  if (!after.frame || !after.points[id]) throw Error(t('{0} 이동 후 점의 위치를 확인할 수 없습니다.', id));
  const world = coordinates(after.frame, result.scene).world;
  const actual = world(after.points[id]);
  if (!reachedTarget(goal, actual))
    throw Error(
      t('{0}는 요청한 좌표에 도달하지 못했습니다. 현재 조건에서 계산한 위치는 ({1}, {2})입니다. 한 축만 지정하거나 이동 기준을 바꿔 주세요.', id, actual.x, actual.y),
    );
  for (const key of held ?? []) {
    const old = start.inspection.points[key];
    const next = after.points[key];
    if (!old || !next || !reachedTarget(view.world(old), world(next)))
      throw Error(t('{0}의 고정 위치를 유지할 수 없습니다.', key));
  }
  return result.dsl;
}
