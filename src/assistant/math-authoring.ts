import { t } from "../i18n/index.js";
import {
  coordinateLinks,
  linkableAxes,
  linkCoordinates,
  releaseCoordinates,
  type LinkAxis,
} from "../math/coordinate-links.js";
import {dragInputs, hasDragSetting, setDragSetting} from "../math/motion/drag-settings.js";
import {pointMotions} from "../math/motion/inputs.js";
import {inputsOf, setInputs, setSlider} from "../math/parameters.js";
import {readSource, type Source} from "../math/source.js";
import {check, entries, list, number, text} from "./math-contract.js";

// Keep directives separate from AI rows. Only independent numeric inputs,
// names and bounded sliders pass through to the same editor DSL.
export function declareVariables(dsl: string, raw: unknown) {
  const changes = entries(raw);
  if (changes.length > 24) throw Error(t('한 번에 변수 24개까지 지정하세요.'));
  for (const [id, change] of changes) {
    if (!/^[a-zA-Z_]\w*$/.test(id) || id in Object.prototype)
      throw Error(t('변수 이름에 영문자, 숫자와 밑줄만 사용하세요.'));
    const data = typeof change === "number" ? {value: change} : change;
    check(data, ["value", "title", "min", "max", "step"], t('변수 {0}', id));
    const s = readSource(dsl);
    const prev = inputsOf(s).get(id);
    const value = number(data.value === undefined ? prev?.value : data.value);
    const title = data.title === undefined ? undefined : text(data.title).trim();
    if (title !== undefined && (!title || title.length > 16 || /[#\u2028\u2029]/.test(title)))
      throw Error(t('{0}의 표시 이름은 1~16자로 입력하세요.', id));
    const bound = data.min !== undefined || data.max !== undefined || data.step !== undefined;
    if (!prev) {
      if (s.byId.has(id) || s.lines.some((line) => line.match(/^\s*@(let|solve)\s*:\s*(\w+)\s*=/)?.[2] === id))
        throw Error(t('기존 작도식과 겹치지 않는 변수 이름을 사용하세요. {0}', id));
      let first = s.lines.findIndex((q) => /^\s*(?:@(let|solve)\s*:|---|\w+\s*:)/.test(q));
      // A title is paired with the very next @let. Insert before its
      // entire documentation block, including linked-axis metadata.
      while (first > 0 && /^\s*#/.test(s.lines[first - 1])) first--;
      s.lines.splice(
        first < 0 ? s.lines.length : first,
        0,
        ...(title ? ["# " + id + ": " + title] : []),
        "@let: " + id + " = " + value,
      );
      dsl = s.lines.join("\n");
    } else {
      if (title && title !== prev.title) {
        if (prev.end.includes("#")) throw Error(t('원문에 적어 둔 변수 설명은 작도 편집에서 바꾸세요.'));
        const name = "# " + id + ": " + title;
        if (s.lines[prev.index - 1]?.match(/^\s*#\s*(\w+)\s*:/)?.[1] === id) s.lines[prev.index - 1] = name;
        else s.lines.splice(prev.index, 0, name);
        dsl = s.lines.join("\n");
      }
      if (bound && prev.slider) dsl = setSlider(dsl, id);
      if (value !== prev.value) dsl = setInputs(dsl, {[id]: value});
    }
    if (bound) {
      const lo = number(data.min === undefined ? prev?.slider?.lo : data.min),
        hi = number(data.max === undefined ? prev?.slider?.hi : data.max);
      const step = number(
        data.step === undefined ? (prev?.slider?.step ?? +((hi - lo) / 100).toPrecision(10)) : data.step,
      );
      dsl = setSlider(dsl, id, {lo, hi, step});
    }
  }
  return dsl;
}

export function unlinkPoints(dsl: string, raw: unknown) {
  for (const name of list(raw)) dsl = releaseCoordinates(readSource(dsl), name);
  return dsl;
}

export function linkPoints(dsl: string, raw: unknown) {
  if (!Array.isArray(raw) || raw.length > 24) throw Error(t('좌표 연결에는 점 목록과 축을 지정하세요.'));
  for (const op of raw) {
    check(op, ["points", "axis", "align"], t('좌표 연결'));
    const axis = text(op.axis).toLowerCase();
    if (!["x", "y", "xy"].includes(axis) || (op.align !== undefined && typeof op.align !== "boolean"))
      throw Error(t('연결할 축은 x, y, xy 중 하나로, 정렬 여부는 true 또는 false로 지정하세요.'));
    dsl = linkCoordinates(readSource(dsl), list(op.points), axis as LinkAxis, op.align === true);
  }
  return dsl;
}

export function editDefaults(dsl: string, raw: unknown) {
  const changes = entries(raw);
  if (changes.length > 24) throw Error(t('한 번에 점 24개의 이동 기준까지 설정할 수 있습니다.'));
  const source = readSource(dsl);
  const motions = pointMotions(source);
  const aliases = new Map<string, string>();
  for (const l of coordinateLinks(source))
    for (const id of l.offsets.keys()) aliases.set(id + "." + l.axis, "@" + l.name);
  for (const [id, pick] of changes) {
    const m = motions.get(id);
    if (!m) throw Error(t('{0}는 드래그할 수 있는 작도점이 아닙니다.', id));
    const fields = dragInputs(m);
    const keys =
      pick === null
        ? undefined
        : (typeof pick === "string" ? [text(pick)] : list(pick)).map((key) => {
            if (fields.has(key)) return key;
            if (fields.has("@" + key)) return "@" + key;
            const linked = aliases.get(key);
            if (linked && fields.has(linked)) return linked;
            throw Error(
              t('{0}의 드래그 설정에는 {1} 중 하나를 사용하세요.', id, [...fields.keys()].slice(0, 24).join(", ")),
            );
          });
    dsl = setDragSetting(readSource(dsl), m, keys && [...new Set(keys)]);
  }
  return dsl;
}

const linking =
  /함께\s*(?:움직|이동)|같이\s*(?:움직|이동)|연동|묶어|좌표\s*연결|[xy]\s*(?:축|좌표)?[을를만]?\s*연결|좌표[를로에 ]*정렬|[xy]\s*(좌표)?[를로에 ]*맞|평행이동|간격\s*유지|수평\s*(?:유지|맞)|수직\s*(?:유지|맞)|직사각형|align|link\b/i;
const releasing = /연결\s*해제|연동\s*해제|묶음\s*해제|연결을?\s*풀|unlink/i;
const dragTask = /드래그|끌\s*때|움직이게|이동\s*기준|움직일\s*수|조작|drag/i;
const sliderTask = /슬라이더|변수|범위\s*설정|조절할?\s*수|간격으로|slider|parameter/i;
export function constructionTips(task: string) {
  const lines: string[] = [];
  if (sliderTask.test(task) || dragTask.test(task) || linking.test(task))
    lines.push(
      'New numeric slider or change its bounds: "variables":{"h":{"value":1,"title":"높이","min":0,"max":2,"step":0.01}}. Unique ASCII names. Use ${h} inside rows like "P: FreePoint(0, ${h})". Never write directives in rows.',
    );
  if (linking.test(task) || releasing.test(task) || dragTask.test(task))
    lines.push(
      'Link numeric FreePoint coordinates after creation: "links":[{"points":["A","B"],"axis":"y","align":true}]. y holds a horizontal line, x a vertical one. align=true matches the first point. Omit to preserve offsets. xy moves together. "unlink":["shiftX"] releases a # link variable.',
    );
  if (dragTask.test(task) || sliderTask.test(task))
    lines.push(
      'Set future drag inputs without moving geometry: "drag":{"M":["A.x","B.x"],"P":["h"]}. Use only related field keys or variable names. null restores defaults. Prefer the active mathControls.inputs for actual value changes.',
    );
  return lines.join("\n");
}

export function constructionExample(s: Source, task: string, ids: string[]) {
  const links = coordinateLinks(s);
  if (releasing.test(task)) {
    const affected = links.filter((l) => ids.some((id) => l.offsets.has(id)));
    if (affected.length) return {unlink: affected.map((l) => l.name)};
  }
  const x = /[xX]\s*(?:좌표|축|만|연결|로)|가로로|세로선|수직/.test(task);
  const y = /[yY]\s*(?:좌표|축|만|연결|로)|세로로|가로선|수평/.test(task);
  const axis = x && !y ? "x" : y && !x ? "y" : "xy";
  if (linking.test(task) && ids.length > 1) {
    const axes = linkableAxes(s, ids);
    const pick = axis === "xy" && axes.length === 2 ? axis : axes.find((k) => k === axis);
    if (pick) {
      const align = pick !== "xy" && /정렬|맞춰|같은|수평|수직/.test(task);
      return {links: [{points: ids, axis: pick, ...(align && {align})}]};
    }
  }
  if (dragTask.test(task) && ids.length) {
    const m = pointMotions(s).get(ids[0]);
    if (m) {
      if (hasDragSetting(s, m.id) && /초기화|기본|원래|해제/.test(task)) return {drag: {[m.id]: null}};
      const fields = [...dragInputs(m)];
      const related = new Set(task.match(/[A-Za-z_]\w*/g));
      const preferred = fields.filter(
        ([, p]) =>
          related.has(p.owner) || (p.owner === "@" && (related.has(p.field) || (!!p.title && task.includes(p.title)))),
      );
      const available = preferred.length ? preferred : fields;
      const match = available.filter(([key, p]) => key.endsWith("." + axis) || (p.owner === "@" && preferred.length));
      const sample = match.length ? match.slice(0, 4) : available.slice(0, 1);
      if (sample.length) return {drag: {[m.id]: sample.map(([k]) => k.replace(/^@/, ""))}};
    }
  }
  if (!s.rows.length && (linking.test(task) || sliderTask.test(task) || dragTask.test(task))) {
    if (sliderTask.test(task))
      return {
        variables: {h: {value: 1, title: "높이", min: -2, max: 2, step: 0.05}},
        rows: ["A: FreePoint(-2, ${h})", "B: FreePoint(2, ${h})", "AB: Segment(A -> B)"],
        labels: {A: "A", B: "B"},
        drag: {A: ["h"], B: ["h"]},
      };
    return {
      points: {A: [-2, -1], B: [2, -1], C: [0, 2]},
      rows: ["AB: Segment(A -> B)", "BC: Segment(B -> C)", "CA: Segment(C -> A)"],
      labels: {A: "A", B: "B", C: "C"},
      links: [{points: ["A", "B"], axis: "y"}],
    };
  }
}
