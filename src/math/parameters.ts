import {readSource, type Source} from "./source.js";

/** Expose only independent, numeric @let values. Derived quantities and roots
 * remain attached to their defining expression when a parent is changed. */
export function inputsOf(s: Source) {
  const inputs = new Map<string, {value: number; index: number; title: string; head: string; end: string}>();
  for (const [index, line] of s.lines.entries()) {
    const q = line.match(
      /^(\s*@let\s*:\s*([a-zA-Z_]\w*)\s*=\s*)([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(\s*(?:#(.*))?)$/,
    );
    if (!q || !Number.isFinite(+q[3])) continue;
    inputs.set(q[2], {value: +q[3], index, title: q[5]?.trim() || q[2], head: q[1], end: q[4]});
  }
  return inputs;
}
export function setInputs(dsl: string, values: Record<string, number>) {
  const s = readSource(dsl),
    inputs = inputsOf(s);
  for (const [id, value] of Object.entries(values)) {
    const q = inputs.get(id);
    if (!q) throw Error("수치로 정한 독립 변수만 바꿀 수 있습니다. " + id);
    if (!Number.isFinite(value)) throw Error("변수에 숫자를 입력하세요. " + id);
    s.lines[q.index] = q.head + value + q.end;
  }
  return s.lines.join("\n");
}
