import {branchOwners, branchSpec, type Branches, type Branch} from "./edit.js";
import {observe} from "../relations/geometry.js";
import {readSource, setFields, type Source} from "../source.js";

/** Ask the same evaluator as the printed file. Some constructors clamp
 * an oversized index to their final root. Stop at the first repeated
 * result, preserving the original ordering for vertical or looping paths. */
export function locateBranches(s: Source, id: string): Branches | undefined {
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
    if (peers.length > 1 && index !== current) continue;
    options.push({...point, index, ...(peers.length === 1 && index !== current && {peer: peers[0]})});
  }
  if (options.length < 2 || !options.some((q) => q.index === current)) return;
  return {label, current, options};
}
