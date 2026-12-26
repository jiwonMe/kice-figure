import { t } from "../i18n/index.js";
import {readSource, type Source} from "./source.js";

export type Slider = {lo: number; hi: number; step: number};
export type Parameter = {value: number; index: number; title: string; head: string; end: string; slider?: Slider};

// This is editor metadata. The standalone exporter treats it as a comment.
// Never let a malformed or stale range trap an imported construction.
const sliderLine = /^\s*#\s*slider\s+([a-zA-Z_]\w*)\s*:\s*(.*?)\s*$/;
export function sliderError(v: Slider, current: number) {
  if (![v.lo, v.hi, v.step, v.hi - v.lo].every(Number.isFinite)) return t("숫자로 범위와 간격을 입력하세요.");
  if (v.lo >= v.hi) return t("최댓값은 최솟값보다 커야 합니다.");
  if (current < v.lo || current > v.hi) return t("현재 값 {0}을 범위에 포함하세요.", current);
  if (v.step <= 0 || v.step > v.hi - v.lo || v.lo + v.step === v.lo || v.hi - v.step === v.hi)
    return t("간격은 0보다 크고 범위 이내여야 합니다.");
}
export function setSlider(dsl: string, name: string, slider?: Slider) {
  const s = readSource(dsl),
    item = inputsOf(s).get(name);
  if (!item) throw Error(t('독립 변수를 선택하세요.'));
  if (slider) {
    const error = sliderError(slider, item.value);
    if (error) throw Error(error);
  }
  const lines = s.lines.filter((line) => line.match(sliderLine)?.[1] !== name);
  if (slider) {
    const index = lines.indexOf(s.lines[item.index]);
    const before = lines[index - 1]?.match(/^\s*#\s*([a-zA-Z_]\w*)\s*:/)?.[1] === name;
    lines.splice(
      index - (before ? 1 : 0),
      0,
      "# slider " + name + ": " + [slider.lo, slider.hi, slider.step].join(", "),
    );
  }
  return lines.join("\n");
}
/** Snap after solving so the finite differences always see a continuous
 * model. Retain exact numeric entry, including a value between ticks. */
export function sliderValue(v: number, {lo, hi, step}: Slider) {
  if (v <= lo) return lo;
  if (v >= hi) return hi;
  const snapped = lo + step * Math.round((v - lo) / step);
  if (Math.abs(hi - v) < Math.abs(snapped - v)) return hi;
  return Math.max(lo, Math.min(hi, Number(snapped.toPrecision(13))));
}

/** Expose only independent, numeric @let values. Derived quantities and roots
 * remain attached to their defining expression when a parent is changed. */
export function inputsOf(s: Source) {
  const inputs = new Map<string, Parameter>();
  const sliders = new Map<string, Slider>();
  for (const line of s.lines) {
    const hint = line.match(sliderLine);
    if (!hint) continue;
    const fields = hint[2].split(",").map((q) => q.trim());
    if (fields.length !== 3 || fields.some((f) => !f)) continue;
    const [lo, hi, step] = fields.map(Number);
    sliders.set(hint[1], {lo, hi, step});
  }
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
    const slider = sliders.get(q[2]);
    inputs.set(q[2], {
      value: +q[3],
      index,
      title,
      head: q[1],
      end: q[4],
      ...(slider && !sliderError(slider, +q[3]) && {slider}),
    });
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
    if (!q) throw Error(t('수치로 정한 독립 변수만 바꿀 수 있습니다. {0}', id));
    if (!Number.isFinite(value)) throw Error(t('변수에 숫자를 입력하세요. {0}', id));
    if (q.slider && (value < q.slider.lo || value > q.slider.hi))
      throw Error(t('{0}에 {1} 이상 {2} 이하로 입력하세요.', q.title, q.slider.lo, q.slider.hi));
    s.lines[q.index] = q.head + value + q.end;
  }
  return s.lines.join("\n");
}
