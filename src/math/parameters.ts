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
    // The standalone KICEDraw CLI requires @let expressions on their own
    // line. Accept its preceding "# name: label" comment as well as the
    // editor's older inline comments. Never consume an unrelated note.
    const comment = s.lines[index - 1]?.match(/^\s*#\s*([a-zA-Z_]\w*)\s*:\s*(.+)$/);
    const title = q[5]?.trim() || (comment?.[1] === q[2] && comment[2].trim()) || q[2];
    inputs.set(q[2], {value: +q[3], index, title, head: q[1], end: q[4]});
  }
  // A short, unique comment is an author-facing dimension label. Keep
  // longer explanations and duplicate names in the source only.
  const labels = new Set<string>(),
    repeated = new Set<string>();
  for (const [name, item] of inputs) {
    if (item.title.length > 16 || (name !== item.title && inputs.has(item.title))) item.title = name;
    if (labels.has(item.title)) repeated.add(item.title);
    labels.add(item.title);
  }
  for (const [name, item] of inputs) if (repeated.has(item.title)) item.title = name;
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
