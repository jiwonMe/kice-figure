import { t } from "../../i18n/index.js";
import {readSource, type Source} from "../source.js";
import {pointMotions, keyOf, inputWriter, type Input} from "../motion/inputs.js";
import {closestMotion} from "../motion/least-squares.js";
import {observe} from "./geometry.js";
import {nearest, rail, residual, type Positions} from "./locus.js";
import {relationError, type Relation} from "./spec.js";

/** Move only the independent ancestors of the chosen endpoint. A midpoint
 * can share an endpoint with the reference segment. Do not edit that
 * shared point or any parameter that determines a reference vertex. */
function drivers(s: Source, rules: Relation[]) {
  const raw = {...s, rows: s.rows.filter((q) => q.section !== "constraints")};
  const motions = pointMotions(raw);
  const targets = new Set(rules.map((r) => r.target).filter((k): k is string => !!k));
  const protectedKeys = new Set<string>();
  const controls = new Map<string, Input>();
  for (const rule of rules)
    for (const id of rule.ids) {
      if (targets.has(id)) continue;
      for (const drive of motions.get(id)?.drives ?? [])
        for (const q of drive.inputs) {
          if (!q.peer) protectedKeys.add(keyOf(q));
        }
    }
  for (const id of targets) {
    const motion = motions.get(id);
    if (!motion) continue;
    for (const group of motion.drives) {
      const usable = group.inputs.filter((q) => !q.peer && !protectedKeys.has(keyOf(q)));
      for (const q of usable) controls.set(keyOf(q), q);
      if (usable.length || group.saved) break;
    }
  }
  return [...controls.values()];
}

const satisfied = (rules: Relation[], pts: Positions) => rules.every((r) => Math.abs(residual(r, pts)) <= 1e-7);

export function resolveLinked(s: Source, rules: Relation[]) {
  const ids = [...new Set(rules.flatMap((r) => r.ids))];
  const inputs = drivers(s, rules);
  const run = observe(s, ids, inputs);
  const first = rules[0];
  const original = inputs.map((q) => q.value);
  const initial = run(original);
  if (!initial) relationError(first.row, t('연결된 점의 위치를 확인할 수 없습니다.'));
  if (satisfied(rules, initial)) return s;
  if (!inputs.length) relationError(first.row, t('기준점을 유지하며 움직일 수 있는 값이 없습니다.'));
  if (inputs.length > 24) relationError(first.row, t('서로 얽힌 조건을 나누어 추가하세요.'));
  // If the point can reach the closest location, this keeps other
  // independent coordinates fixed even near a horizontal tangent.
  let seed: number[] | undefined;
  if (first.target && rules.every((r) => r.target === first.target)) {
    const id = first.target;
    const at = initial.get(id)!;
    const goal = nearest(
      at,
      rules.map((r) => rail(r, initial)),
    );
    if (!goal) relationError(first.row, t('{0}에서 조건을 함께 만족하는 위치가 없습니다.', id));
    const solution = closestMotion(
      inputs,
      [goal.x - at.x, goal.y - at.y],
      (values) => {
        const point = run(values)?.get(id);
        return point && [point.x, point.y];
      },
      true,
    );
    seed = solution.values;
    const reached = run(seed);
    if (reached && satisfied(rules, reached)) return readSource(inputWriter(s, inputs)(seed));
  }
  // A point on a constrained path may never reach the closest location
  // but still intersect the requested line or circle farther along it.
  const differences = (pts: Positions) => rules.map((r) => residual(r, pts) * 100);
  const before = differences(initial);
  if (!before.every(Number.isFinite)) relationError(first.row, t('조건의 두 점이 겹칩니다.'));
  const solution = closestMotion(
    inputs,
    before.map((q) => -q),
    (values) => {
      const p = run(values);
      const v = p && differences(p);
      return v?.every(Number.isFinite) ? v : undefined;
    },
    true,
    seed,
  );
  const next = run(solution.values);
  if (!next || !satisfied(rules, next))
    relationError(first.row, t('기존 작도를 유지하면서 이 조건을 만족할 수 없습니다.'));
  return readSource(inputWriter(s, inputs)(solution.values));
}
