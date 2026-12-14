import {
  appendDeclarations,
  declaration,
  directions,
  isFree,
  maxSourceLength,
  quote,
  readSource,
  setAnnotation,
  setFields,
  type Fields,
  unquote,
} from "../math/source.js";
import {
  linkedPoints,
  makeFunction,
  normalizeFormula,
  removeRows,
  setAxes,
  setFrame,
  updateLabel,
} from "../math/edit.js";
import {inputsOf, setInputs} from "../math/parameters.js";
import type {RecordNode} from "../workspace/figure-path.js";

const dict = (v: unknown): v is RecordNode => !!v && typeof v === "object" && !Array.isArray(v);
function check(v: unknown, keys: string[], what: string): asserts v is RecordNode {
  if (!dict(v) || Object.keys(v).some((k) => !keys.includes(k)))
    throw Error(what + "에 사용할 수 있는 항목은 " + keys.join(", ") + "입니다.");
}
function number(v: unknown) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw Error("수학 작도의 수치는 숫자로 입력하세요.");
  return v;
}
function text(v: unknown) {
  if (typeof v !== "string" || v.length > 1200 || /[\r\n]/.test(v))
    throw Error("수학 작도 항목은 짧은 한 줄로 입력하세요.");
  return v;
}
function list(v: unknown) {
  if (!Array.isArray(v) || v.length > 200) throw Error("수학 작도에는 200개 이내의 배열을 사용하세요.");
  return v.map(text);
}
function entries(v: unknown) {
  if (v === undefined) return [];
  if (!dict(v) || Object.keys(v).length > 200) throw Error("수학 작도에는 객체 ID와 값의 쌍을 지정하세요.");
  return Object.entries(v);
}
function applyRows(dsl: string, rows: string[]) {
  const s = readSource(dsl);
  const used = new Set<string>();
  const objects: string[] = [],
    notes: string[] = [];
  for (const row of rows) {
    const q = declaration(row);
    if (!q || used.has(q.id)) throw Error("작도식을 확인하세요. 한 줄에 한 ID를 사용하세요. " + row.slice(0, 70));
    used.add(q.id);
    const prev = s.byId.get(q.id);
    if (prev) {
      if (q.kind !== prev.kind) throw Error(q.id + "의 기존 작도 관계를 유지하거나 새 ID를 사용하세요.");
      s.lines[prev.index] = row + (q.comment ? "" : prev.comment);
    } else if (
      ["Annotation", "Text", "AngleAnnotation", "FillRegion", "LengthAnnotation", "TickAnnotation"].includes(q.kind)
    )
      notes.push(row);
    else objects.push(row);
  }
  return appendDeclarations(s.lines.join("\n"), objects, notes);
}
function styleOf(raw: unknown) {
  const fields: Fields = {};
  for (const [k, v] of entries(raw)) {
    switch (k) {
      case "pointSize":
      case "lineWidth":
      case "labelSize":
      case "labelDistance":
        fields[k] = number(v);
        break;
      case "labelPosition":
        if (!directions.some((q) => q === v)) throw Error("라벨 방향을 확인하세요.");
        fields[k] = quote(v);
        break;
      case "lineDash":
        if (!Array.isArray(v) || v.length > 8 || v.some((n) => number(n) <= 0))
          throw Error("점선은 [4,3], 실선은 []로 지정하세요.");
        fields[k] = v.length ? JSON.stringify(v) : undefined;
        break;
      case "visible":
        if (typeof v !== "boolean") throw Error("visible은 true 또는 false입니다.");
        fields[k] = v;
        break;
      default:
        throw Error("지원하지 않는 작도 서식입니다. " + k);
    }
  }
  return fields;
}
export const mathInstructions = `KICEDraw. Use one native mathDiagram via a math preset. The stored dsl is text. To EDIT use op "replace" at its exact /dsl path with a compact JSON OBJECT value containing only changes. At insertion the same object goes in set.dsl. Never rewrite the whole source, type or IDs. World coordinates inside dsl are x right, y UP in frame [left,bottom,width,height]. Keep points and text inside that frame. No executable code. Preserve constraints. Use plain uppercase point labels, $...$ for formulas, escape each backslash twice in JSON.
Allowed recipe keys (all optional):
points maps new or numeric FreePoint IDs to [x,y]. Never override a dependent point. parameters maps existing numeric @let names to numbers, never edit @solve. functions maps IDs to formula strings (existing) or {"formula":"x^2/3","xMin":-3,"xMax":3}. Use x, *, ^, pi, sin, cos, exp, log, sqrt. No JS or TeX inside functions.
rows is an array of ONE declaration per string, new unique ASCII IDs or same-kind updates. Examples "M: MidPoint(B, C)", "AM: Segment(A -> M)", "H: Projection(A onto B -> C)", "P: PointOnPath(f, t=0.6)" (t from 0 to 1), "J: Intersect(f, g, index=0)". Follow the supplied examples for other kinds. No section markers or directives in rows.
labels maps point, angle and Text IDs to new display strings. style maps object IDs to any of {pointSize,lineWidth,lineDash,labelPosition,labelSize,labelDistance,visible}. Use "bottom-left", "top", "right" etc, lineDash [4,3] for a guide or [] for solid. axes takes true, false or {xMin,xMax,yMin,yMax}. frame takes four numbers in an array. remove is an array of IDs including dependents. Never remove an unrelated object.`;
/** Compact JSON inside a /dsl replacement is an edit recipe. Resolve it
 * against the current source and store only the resulting KICEDraw string. */
export function editMath(dsl: string, raw: unknown) {
  check(raw, ["rows", "parameters", "points", "functions", "labels", "style", "frame", "axes", "remove"], "작도 수정");
  if (raw.frame !== undefined) {
    const {frame} = raw;
    if (!Array.isArray(frame) || frame.length !== 4) throw Error("작도 범위는 [x,y,너비,높이]로 입력하세요.");
    const [x, y, width, height] = frame.map(number);
    dsl = setFrame(dsl, {x, y, width, height});
  }
  if (raw.axes !== undefined) {
    if (typeof raw.axes === "boolean") dsl = setAxes(dsl, raw.axes);
    else {
      check(raw.axes, ["xMin", "xMax", "yMin", "yMax"], "좌표축");
      dsl = setAxes(dsl, true, Object.fromEntries(entries(raw.axes).map(([k, v]) => [k, number(v)])));
    }
  }
  if (raw.parameters !== undefined)
    dsl = setInputs(dsl, Object.fromEntries(entries(raw.parameters).map(([id, v]) => [id, number(v)])));
  if (raw.rows !== undefined) dsl = applyRows(dsl, list(raw.rows));
  for (const [id, v] of entries(raw.points)) {
    if (!/^[a-zA-Z_]\w*$/.test(id) || !Array.isArray(v) || v.length !== 2) throw Error("점은 ID와 [x,y]로 지정하세요.");
    const source = readSource(dsl),
      q = source.byId.get(id);
    const coords = v.map((n) => String(number(n)));
    if (q && !isFree(q)) {
      const parents = linkedPoints(source, [id]).filter((k) => isFree(source.byId.get(k)!));
      throw Error(
        id +
          "는 종속 객체입니다. " +
          (parents.length ? "기준점 " + parents.join(", ") : "기준점 또는 변수") +
          "를 변경하세요.",
      );
    }
    dsl = q ? setFields(dsl, id, {}, coords) : appendDeclarations(dsl, [id + ": FreePoint(" + coords.join(", ") + ")"]);
  }
  for (const [id, v] of entries(raw.functions)) {
    if (!/^[a-zA-Z_]\w*$/.test(id)) throw Error("함수 ID는 영문자로 시작하세요.");
    const q = readSource(dsl).byId.get(id);
    const arg = typeof v === "string" ? {formula: v} : v;
    check(arg, ["formula", "xMin", "xMax"], "함수");
    const formula = text(arg.formula ?? unquote(q?.positional[0]));
    if (!q) {
      dsl = makeFunction(dsl, formula, [number(arg.xMin), number(arg.xMax)], undefined, {}, id).dsl;
      continue;
    }
    if (q.kind !== "Function" || !normalizeFormula(formula)) throw Error("함수의 ID와 식을 확인하세요. " + id);
    const fields: Fields = {};
    if (arg.xMin !== undefined) fields.xMin = number(arg.xMin);
    if (arg.xMax !== undefined) fields.xMax = number(arg.xMax);
    // A bound or the entire domain may depend on an @let or @solve expression.
    dsl = setFields(dsl, id, fields, [quote(normalizeFormula(formula))]);
  }
  for (const [id, v] of entries(raw.labels)) dsl = updateLabel(dsl, id, text(v));
  for (const [id, v] of entries(raw.style)) {
    const q = readSource(dsl).byId.get(id);
    if (!q || q.section !== "objects") throw Error("선·점 서식을 바꿀 객체 ID를 확인하세요. " + id);
    dsl = setAnnotation(dsl, id, styleOf(v));
  }
  if (raw.remove !== undefined) {
    const ids = list(raw.remove);
    const source = readSource(dsl);
    if (ids.some((id) => !source.byId.has(id))) throw Error("지울 객체의 ID를 확인하세요.");
    const next = removeRows(dsl, ids);
    if (next.affected.length) throw Error("함께 삭제할 종속 객체도 지정하세요. " + next.affected.join(", "));
    dsl = next.dsl;
  }
  if (dsl.length > maxSourceLength) throw Error("수학 도면의 원문은 60,000자까지 지원합니다.");
  return dsl;
}
export function mathExample(dsl: string, task: string) {
  const s = readSource(dsl);
  const rows = s.rows
    .filter((q) => q.section === "objects")
    .sort((a, b) => Number(task.includes(b.id)) - Number(task.includes(a.id)));
  const point = rows.find(isFree);
  const fn = rows.find((q) => q.kind === "Function");
  const label = rows.find((q) => s.notes.get(q.id)?.fields.label);
  if (label && /이름|라벨|문자|표기|label/i.test(task)) return {labels: {[label.id]: label.id === "P" ? "Q" : "P"}};
  const inputs = inputsOf(s);
  for (const [id, q] of inputs) if (task.includes(id)) return {parameters: {[id]: +(q.value + 0.1).toFixed(5)}};
  if (fn) return {functions: {[fn.id]: unquote(fn.positional[0]) + "+0.2"}};
  if (point) return {points: {[point.id]: [+(Number(point.positional[0]) + 0.2).toFixed(5), +point.positional[1]]}};
  if (!rows.length) return {functions: {f: {formula: "x^2/3-1", xMin: -3, xMax: 3}}};
  return {labels: {[rows[0].id]: "P"}};
}
