import { t } from "../../i18n/index.js";
import {branchOwners, branchSpec, type Branches, type Branch} from "./edit.js";
import {observe} from "../relations/geometry.js";
import {readSource, setFields, type Source} from "../source.js";

/** Ask the same evaluator as the printed file. Some constructors clamp
 * an oversized index to their final root. Stop at the first repeated
 * result, preserving the original ordering for vertical or looping paths. */
export function locateBranches(s: Source, id: string, creating = false): Branches | undefined {
  const row = s.byId.get(id);
  const spec = row && branchSpec(row);
  if (!row || !spec) return;
  const {current, label, limit} = spec;
  const owners = branchOwners(s, row);
  const options: Branch[] = [];
  const source = s.lines.join("\n");
  const tol = Math.max(s.frame?.width ?? 1, s.frame?.height ?? 1) * 1e-8;
  for (let index = 0; index < limit; index++) {
    const test = index === current ? s : readSource(setFields(source, id, {index}));
    const point = observe(test, [id])([])?.get(id);
    if (!point || !Number.isFinite(point.x + point.y)) break;
    if (options.some((q) => Math.hypot(q.x - point.x, q.y - point.y) < tol)) break;
    const peers = owners.get(index) ?? [];
    if (!creating && peers.length > 1 && index !== current) continue;
    options.push({...point, index, ...(peers.length === 1 && index !== current && {peer: peers[0]})});
  }
  if (options.length < (creating ? 1 : 2) || !options.some((q) => q.index === current)) return;
  return {label, current, options};
}

export type IntersectionAttempt = {intersection: string; at: {x: number; y: number}; tolerance?: number};
/** Creation picks the root by position, before printing and label arrangement.
 * Existing points on the same pair keep their own indices. */
export function chooseIntersection(dsl: string, {intersection: id, at, tolerance}: IntersectionAttempt) {
  const source = readSource(dsl);
  if (source.byId.get(id)?.kind !== "Intersect") return dsl;
  const roots = locateBranches(source, id, true);
  if (!roots) {
    if (tolerance != null) throw Error(t('이 위치의 교점을 확인할 수 없습니다. 두 경로를 다시 선택하세요.'));
    return dsl;
  }
  const gap = (q: Branch) => Math.hypot(q.x - at.x, q.y - at.y);
  const best = roots.options.reduce((a, b) => (gap(a) <= gap(b) ? a : b));
  if (tolerance != null && gap(best) > tolerance)
    throw Error(t('가까운 교점이 없습니다. 두 경로가 실제로 만나는 위치를 선택하세요.'));
  return best.index === roots.current ? dsl : setFields(dsl, id, {index: best.index});
}
