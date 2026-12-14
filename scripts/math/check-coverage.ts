import {setFrame} from "../../src/math/edit.js";
import {readSource, type Source} from "../../src/math/source.js";
import {inputsOf} from "../../src/math/parameters.js";
import {keyOf, type Input, type Motions} from "../../src/math/motion/inputs.js";
import {measure} from "../../src/math/motion/measure.js";
import {variations} from "../../src/math/motion/variations.js";
import type {Frame} from "../../src/math/types.js";

export const coverage = {points: 0, tested: 0, missing: 0};

/** Start from every independent control on the sheet, including parameters
 * only used by nested constructions. Do not depend on the selected point's
 * graph traversal to decide which values can affect it. */
export function independentInputs(s: Source, motions: Motions) {
  const fields = new Map<string, Input>();
  for (const m of motions.values())
    for (const d of m.drives) for (const q of d.inputs) if (!q.peer) fields.set(keyOf(q), q);
  for (const [field, item] of inputsOf(s)) {
    const q = {owner: "@", field, value: item.value, ...item.slider};
    fields.set(keyOf(q), q);
  }
  return [...fields.values()];
}

export function checkCoverage(
  code: string,
  source: Source,
  width: number,
  frame: Frame | undefined,
  inputs: Input[],
  measured: Motions,
) {
  const targets = [...measured.values()].filter((q) => q.local !== "free");
  if (!frame || !inputs.length || !targets.length) return;
  const advertised = targets.map((m) => new Set(m.drives.flatMap((d) => d.inputs.map(keyOf))));
  const s = source.frame ? source : readSource(setFrame(source.lines.join("\n"), frame));
  // Evaluate all points in one scene per perturbation. This also catches
  // omitted controls under a slider, a shared origin or a hidden anchor.
  const probe = measure(
    s,
    width,
    targets.map((q) => q.id),
    inputs,
  );
  const initial = inputs.map((q) => q.value);
  const before = probe(initial);
  if (!before) throw Error(code + " · 이동 범위를 검사할 초기 점이 누락되었습니다.");
  coverage.points += targets.length;
  for (const [i, input] of inputs.entries()) {
    const key = keyOf(input);
    const missing = new Set<number>();
    let valid = 0;
    for (const value of variations(input, input.value, 0.02)) {
      const trial = probe(initial.with(i, value));
      if (!trial) continue;
      for (const [j, m] of targets.entries()) {
        if (advertised[j].has(key) || missing.has(j)) continue;
        if (!valid) coverage.tested++;
        if (Math.hypot(trial[2 * j] - before[2 * j], trial[2 * j + 1] - before[2 * j + 1]) <= 0.002) continue;
        missing.add(j);
        console.error(code, m.id, key, "점이 움직이지만 이동 기준에서 이 입력을 찾을 수 없습니다.");
        coverage.missing++;
      }
      if (++valid >= 2) break;
    }
  }
}
