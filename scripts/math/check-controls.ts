import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";
import {controlValues, writeControlValues} from "../../src/math/motion/control-values.js";
import {keyOf, type Drive} from "../../src/math/motion/inputs.js";
import type {Source} from "../../src/math/source.js";
import type {MathDiagramMark, Vec} from "../../src/math/types.js";

export const controls = {moved: 0, repeated: 0, failed: 0};

/** A working drag can mask a redundant or inactive field. Change one
 * exposed value at a time and require the actual print to track that point.
 * A field may appear both in a group and in an individual driver. */
export function checkControls(
  code: string,
  mark: MathDiagramMark,
  source: Source,
  id: string,
  from: Vec,
  drives: Drive[],
) {
  const seen = new Set<string>();
  for (const drive of drives) {
    const fields = controlValues(source, id, drive);
    if (writeControlValues(source, fields, []) !== undefined)
      throw Error(code + " " + id + "에서 연결값 패널을 여는 것만으로 원문이 바뀌었습니다.");
    for (const [i, field] of fields.entries()) {
      const key = keyOf(field.input);
      if (seen.has(key)) {
        controls.repeated++;
        continue;
      }
      seen.add(key);
      let reason = "점이 움직이지 않았습니다.";
      const delta = Math.max(field.step, Math.abs(field.value) * 0.01);
      const moved = [1, -1, 0.1, -0.1, 10, -10, 0.01, -0.01, 0.001, -0.001].some((factor) => {
        try {
          const raw: string[] = [];
          raw[i] = String(field.value + factor * delta);
          const dsl = writeControlValues(source, fields, raw);
          if (!dsl) return false;
          const next = {...mark, dsl};
          const p = inspectMath(next, renderMathSync(next, true), false).points[id];
          return p && Math.hypot(p.x - from.x, p.y - from.y) > 1e-5;
        } catch (e) {
          reason = String(e).split("\n")[0];
          return false;
        }
      });
      if (moved) controls.moved++;
      else {
        controls.failed++;
        console.error(code, id, key, field.name, reason);
      }
    }
  }
}
