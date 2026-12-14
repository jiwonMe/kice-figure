import {editLocations} from "../../src/assistant/math-branches.js";
import {branchSpec, chooseBranch} from "../../src/math/branches/edit.js";
import {verifyBranches} from "../../src/math/branches/verify.js";
import {coordinates, length} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {renderMathSync, ConstructionError} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {Frame, MathDiagramMark, Vec} from "../../src/math/types.js";

export const branches = {indexed: 0, points: 0, moves: 0, paired: 0, guarded: 0, failed: 0};

/** Reproduce a numbered pick through the exact AI edit recipe. Compare
 * printed positions for both endpoints with the markers on the original
 * canvas. A root ruled out by the remaining construction is not a move. */
export function checkBranches(code: string, mark: MathDiagramMark, frame: Frame) {
  const s = readSource(mark.dsl);
  for (const row of s.rows) {
    if (!branchSpec(row)) continue;
    branches.indexed++;
    const id = row.id;
    const b = studyPoint(mark, id, frame, undefined, true)?.branches;
    if (!b) continue;
    branches.points++;
    const candidates = verifyBranches(mark, id, b);
    const previous = b.options.find((q) => q.index === b.current)!;
    const known = new Map([[id, candidates]]);
    for (const [i, spot] of candidates.options.entries()) {
      if (spot.index === b.current) continue;
      const number = i + 1;
      try {
        if (spot.blocked) {
          const dsl = chooseBranch(s, id, spot.index, spot.peer);
          try {
            renderMathSync({...mark, dsl});
          } catch (e) {
            if (!(e instanceof ConstructionError)) throw e;
            branches.guarded++;
            continue;
          }
          throw Error("출력 가능한 위치가 제외되었습니다.");
        }
        const choice = spot.peer ? {number, swap: spot.peer} : number;
        const dsl = editLocations(mark.dsl, {[id]: choice}, known);
        const next = {...mark, dsl};
        const print = renderMathSync(next);
        const inspection = inspectMath(next, print, false);
        const view = coordinates(inspection.frame!, print.scene);
        const at = (key: string, target: Vec) => {
          const p = inspection.points[key];
          if (!p || length(p, view.canvas(target)) > 0.1) throw Error(key + "의 출력 좌표가 표시 위치와 다릅니다.");
        };
        at(id, spot);
        if (spot.peer) {
          at(spot.peer, previous);
          branches.paired++;
        }
        branches.moves++;
      } catch (e) {
        console.error(code, id, number + "번", e instanceof Error ? e.message : e);
        branches.failed++;
      }
    }
  }
}
