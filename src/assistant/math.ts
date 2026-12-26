import { t } from "../i18n/index.js";
import {attachmentExample, editAttachment, type PointAttachments} from "./math-attachments.js";
import {heldPoints} from "../math/motion/hold.js";
import {editHolds} from "./math-movement.js";
import {locationExample, editLocations, type Locations} from "./math-branches.js";
import {branchSpec} from "../math/branches/edit.js";
import {relationExample, editRelations, releaseRelations} from "./math-relations.js";
import {relations, titles} from "../math/relations/spec.js";
import type {Positions} from "../math/relations/locus.js";
import {controlKey, editMathGrips, mathSelection} from "./math-controls.js";
import {controlValues, type ControlValue} from "../math/motion/control-values.js";
import {pointMotions} from "../math/motion/inputs.js";
import {
  appendDeclarations,
  declaration,
  directions,
  isFree,
  maxSourceLength,
  pointKinds,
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
import {check, number, text, list, entries} from "./math-contract.js";
import {declareVariables, editDefaults, linkPoints, unlinkPoints, constructionExample} from "./math-authoring.js";

function applyRows(dsl: string, rows: string[]) {
  const s = readSource(dsl);
  const used = new Set<string>();
  const bound = new Set(relations(s).map((r) => r.target));
  const objects: string[] = [],
    notes: string[] = [];
  for (const row of rows) {
    const q = declaration(row);
    if (!q || used.has(q.id)) throw Error(t('작도식을 확인하세요. 한 줄에 한 ID를 사용하세요. {0}', row.slice(0, 70)));
    if (Object.hasOwn(titles, q.kind)) throw Error(t('행 대신 relations에 작도 조건을 지정하세요.'));
    if (bound.has(q.id))
      throw Error(t('{0}는 작도 조건을 따르는 점입니다. controls로 조절하거나 먼저 조건을 해제하세요.', q.id));
    used.add(q.id);
    const prev = s.byId.get(q.id);
    if (prev) {
      if (q.kind !== prev.kind) throw Error(t('{0}의 기존 작도 관계를 유지하거나 새 ID를 사용하세요.', q.id));
      if (branchSpec(prev) && (prev.fields.index ?? "0") !== (q.fields.index ?? "0"))
        throw Error(t('{0}의 위치는 도판에서 해당 점을 선택하고 locations로 바꾸세요.', q.id));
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
        if (!directions.some((q) => q === v)) throw Error(t('라벨 방향을 확인하세요.'));
        fields[k] = quote(v);
        break;
      case "lineDash":
        if (!Array.isArray(v) || v.length > 8 || v.some((n) => number(n) <= 0))
          throw Error(t('점선은 [4,3], 실선은 []로 지정하세요.'));
        fields[k] = v.length ? JSON.stringify(v) : undefined;
        break;
      case "visible":
        if (typeof v !== "boolean") throw Error(t('visible은 true 또는 false입니다.'));
        fields[k] = v;
        break;
      default:
        throw Error(t('지원하지 않는 작도 서식입니다. {0}', k));
    }
  }
  return fields;
}
export const mathInstructions = `KICEDraw. Use one native mathDiagram via a math preset. The stored dsl is text. To EDIT use op "replace" at its exact /dsl path with a compact JSON OBJECT value containing only changes. At insertion the same object goes in set.dsl. Never rewrite the whole source, type or IDs. World coordinates inside dsl are x right, y UP in frame [left,bottom,width,height]. Keep points and text inside that frame. No executable code. Preserve constraints. Use plain uppercase point labels, $...$ for formulas, escape each backslash twice in JSON.
Optional recipe keys:
For a selected point in mathControls, controls maps its ID to an object of numbers keyed exactly as in its inputs. Use only that drive and respect min/max. Values are absolute except unit delta. Angles use degrees. Do not write world.
points maps new or unconstrained numeric FreePoint IDs to [x,y]. Never override a dependent point. Use move for a target or displacement of an existing plane point, e.g. "move":{"H":{"x":1}}. For other linked geometry, parameters maps existing numeric @let names to numbers. # drag names the preferred inputs. # slider gives min,max,step. Retain formulas, branches and @solve. functions maps IDs to formula strings (existing) or {"formula":"x^2/3","xMin":-3,"xMax":3}. Use x, *, ^, pi, sin, cos, exp, log, sqrt. No JS or TeX inside functions.
rows is an array of ONE declaration per string, new unique ASCII IDs or same-kind updates. Examples "M: MidPoint(B, C)", "AM: Segment(A -> M)", "H: Projection(A onto B -> C)", "P: PointOnPath(f, t=0.6)" (t from 0 to 1), "J: Intersect(f, g, index=0)". For an intercept use "R: Intersect(f, Axis(x), index=0)" or Axis(y). Use x/y even for renamed axes. Never use PointOnPath(Axis(...)) or guess another root of an existing point. Follow the supplied examples for other kinds. No section markers or directives in rows.
labels maps point, angle and Text IDs to new display strings. style maps object IDs to any of {pointSize,lineWidth,lineDash,labelPosition,labelSize,labelDistance,visible}. Use "bottom-left", "top", "right" etc, lineDash [4,3] for a guide or [] for solid. axes takes true, false or {xMin,xMax,yMin,yMax}. frame takes four numbers in an array. remove is an array of IDs including dependents. Never remove an unrelated object.`;
/** Compact JSON inside a /dsl replacement is an edit recipe. Resolve it
 * against the current source and store only the resulting KICEDraw string. */
export function editMath(
  dsl: string,
  raw: unknown,
  positions?: Positions,
  locations?: Locations,
  attachments?: PointAttachments,
) {
  check(
    raw,
    [
      "rows",
      "variables",
      "links",
      "unlink",
      "relations",
      "releaseRelations",
      "drag",
      "hold",
      "parameters",
      "controls",
      "locations",
      "attach",
      "points",
      "functions",
      "labels",
      "style",
      "frame",
      "axes",
      "remove",
    ],
    t('작도 수정'),
  );
  if (raw.attach !== undefined) {
    check(raw, ["attach"], t('점 연결'));
    return editAttachment(dsl, raw.attach, attachments);
  }
  if (raw.locations !== undefined) dsl = editLocations(dsl, raw.locations, locations);
  if (raw.frame !== undefined) {
    const {frame} = raw;
    if (!Array.isArray(frame) || frame.length !== 4) throw Error(t('작도 범위는 [x,y,너비,높이]로 입력하세요.'));
    const [x, y, width, height] = frame.map(number);
    dsl = setFrame(dsl, {x, y, width, height});
  }
  if (raw.axes !== undefined) {
    if (typeof raw.axes === "boolean") dsl = setAxes(dsl, raw.axes);
    else {
      check(raw.axes, ["xMin", "xMax", "yMin", "yMax"], t('좌표축'));
      dsl = setAxes(dsl, true, Object.fromEntries(entries(raw.axes).map(([k, v]) => [k, number(v)])));
    }
  }
  if (raw.releaseRelations !== undefined) dsl = releaseRelations(dsl, raw.releaseRelations);
  if (raw.unlink !== undefined) dsl = unlinkPoints(dsl, raw.unlink);
  if (raw.variables !== undefined) dsl = declareVariables(dsl, raw.variables);
  if (raw.parameters !== undefined)
    dsl = setInputs(dsl, Object.fromEntries(entries(raw.parameters).map(([id, v]) => [id, number(v)])));
  if (raw.controls !== undefined) dsl = editMathGrips(dsl, entries(raw.controls), positions);
  if (raw.rows !== undefined) dsl = applyRows(dsl, list(raw.rows));
  for (const [id, v] of entries(raw.points)) {
    if (!/^[a-zA-Z_]\w*$/.test(id) || !Array.isArray(v) || v.length !== 2) throw Error(t('점은 ID와 [x,y]로 지정하세요.'));
    const source = readSource(dsl),
      q = source.byId.get(id);
    const coords = v.map((n) => String(number(n)));
    if (q && relations(source).some((r) => r.target === id))
      throw Error(t('{0}는 작도 조건을 따르는 점입니다. controls로 조절하거나 먼저 조건을 해제하세요.', id));
    if (q && !isFree(q)) {
      const parents = linkedPoints(source, [id]).filter((k) => isFree(source.byId.get(k)!));
      throw Error(
        t('{0}는 종속 객체입니다. {1}를 변경하세요.', id, (parents.length ? t('기준점 {0}', parents.join(", ")) : t('기준점 또는 변수'))),
      );
    }
    dsl = q ? setFields(dsl, id, {}, coords) : appendDeclarations(dsl, [id + ": FreePoint(" + coords.join(", ") + ")"]);
  }
  for (const [id, v] of entries(raw.functions)) {
    if (!/^[a-zA-Z_]\w*$/.test(id)) throw Error(t('함수 ID는 영문자로 시작하세요.'));
    const q = readSource(dsl).byId.get(id);
    const arg = typeof v === "string" ? {formula: v} : v;
    check(arg, ["formula", "xMin", "xMax"], t('함수'));
    const formula = text(arg.formula ?? unquote(q?.positional[0]));
    if (!q) {
      dsl = makeFunction(dsl, formula, [number(arg.xMin), number(arg.xMax)], undefined, {}, id).dsl;
      continue;
    }
    if (q.kind !== "Function" || !normalizeFormula(formula)) throw Error(t('함수의 ID와 식을 확인하세요. {0}', id));
    const fields: Fields = {};
    if (arg.xMin !== undefined) fields.xMin = number(arg.xMin);
    if (arg.xMax !== undefined) fields.xMax = number(arg.xMax);
    // A bound or the entire domain may depend on an @let or @solve expression.
    dsl = setFields(dsl, id, fields, [quote(normalizeFormula(formula))]);
  }
  for (const [id, v] of entries(raw.labels)) dsl = updateLabel(dsl, id, text(v));
  for (const [id, v] of entries(raw.style)) {
    const q = readSource(dsl).byId.get(id);
    if (!q || q.section !== "objects") throw Error(t('선·점 서식을 바꿀 객체 ID를 확인하세요. {0}', id));
    dsl = setAnnotation(dsl, id, styleOf(v));
  }
  if (raw.remove !== undefined) {
    const ids = list(raw.remove);
    const source = readSource(dsl);
    if (ids.some((id) => !source.byId.has(id))) throw Error(t('지울 객체의 ID를 확인하세요.'));
    const next = removeRows(dsl, ids);
    if (next.affected.length) throw Error(t('함께 삭제할 종속 객체도 지정하세요. {0}', next.affected.join(", ")));
    dsl = next.dsl;
  }
  if (raw.links !== undefined) dsl = linkPoints(dsl, raw.links);
  if (raw.relations !== undefined) dsl = editRelations(dsl, raw.relations);
  if (raw.drag !== undefined) dsl = editDefaults(dsl, raw.drag);
  if (raw.hold !== undefined) dsl = editHolds(dsl, raw.hold, positions);
  if (dsl.length > maxSourceLength) throw Error(t('수학 도면의 원문은 60,000자까지 지원합니다.'));
  return dsl;
}
function sampleValue(v: number, min?: number, max?: number, step?: number) {
  const by = step ?? 0.1;
  const sign = max != null && v + by > max ? -1 : 1;
  const next = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, v + sign * by));
  return +next.toPrecision(12);
}
export function mathExample(
  dsl: string,
  task: string,
  focus?: string,
  path?: string,
  positions?: Positions,
  locations?: Locations,
  attachments?: PointAttachments,
) {
  const s = readSource(dsl);
  const {ids, grips} = path ? mathSelection(focus, path) : mathSelection();
  // A one-letter ID like 'a' must not match 'label' or 'math.CAL-07'.
  const tokens = new Set(task.match(/[A-Za-z_]\w*/g));
  const priority = (id: string) => Number(ids.includes(id)) * 4 + Number(tokens.has(id));
  const rows = s.rows.slice().sort((a, b) => priority(b.id) - priority(a.id));
  const objects = rows.filter((q) => q.section === "objects");
  const attachment = attachmentExample(s, task, ids, attachments);
  if (attachment !== undefined) return attachment;
  const caption = rows.find(
    (q) => q.kind === "Text" || s.notes.get(q.id)?.fields.label || (priority(q.id) > 0 && pointKinds.has(q.kind)),
  );
  if (caption && /이름|라벨|문자|표기|label/i.test(task))
    return {labels: {[caption.id]: caption.id === "P" ? "Q" : "P"}};
  const location = locationExample(task, ids, locations);
  if (location !== undefined) return location;
  const active = grips.find((g) => g.held && s.byId.has(g.id));
  const hold = /고정|제자리|그대로|움직이지 않|잠금|hold|stationary|keep .{1,14}fixed/i.test(task);
  if (hold) {
    const points = [...new Set([...ids, ...tokens])].filter((id) => pointKinds.has(s.byId.get(id)?.kind ?? ""));
    if (/해제|풀어|풀고|초기화|release|unlock/i.test(task)) {
      const current = points.find((id) => heldPoints(s, id));
      if (current) return {hold: {[current]: null}};
    }
    const named = (pattern: RegExp) => points.find((id) => pattern.test(task.split(id).slice(1).join(" ").trimStart()));
    const fixed = named(/^(?:은|는|을|를|이|가)?\s*(?:그대로|제자리|고정|잠금|움직이지 않)/);
    const moving = named(/^(?:은|는|을|를|이|가)?\s*(?:움직|이동|옮|끌|드래그)/) ?? points.find((id) => id !== fixed);
    const rest = points.filter((id) => id !== moving);
    if (moving && rest.length && rest.length <= 5 && !heldPoints(s, moving)) return {hold: {[moving]: rest}};
  }
  if (active && /이동|옮|끌|움직|좌표|왼쪽|오른쪽|위로|아래로|move|shift/i.test(task)) return;
  const condition = relationExample(s, task, ids);
  if (condition) return condition;
  const edit = constructionExample(
    s,
    task,
    ids.length ? ids : objects.filter((q) => tokens.has(q.id) && pointKinds.has(q.kind)).map((q) => q.id),
  );
  if (edit) return edit;
  const inputs = inputsOf(s);
  const preference = (id: string, label: string) => {
    const vertical = /위로|아래로|높이|세로|y좌표/.test(task);
    const horizontal = /오른쪽|왼쪽|너비|가로|x좌표/.test(task);
    const angle = /회전|각도/.test(task);
    return (
      Number(tokens.has(id)) * 4 +
      Number(label.length > 1 && task.includes(label)) * 3 +
      Number(
        (vertical && /(?:Y$|높이|세로)/.test(label)) ||
          (horizontal && /(?:X$|가로|너비)/.test(label)) ||
          (angle && /회전각/.test(label)),
      )
    );
  };
  if (grips.length) {
    const motions = pointMotions(s, positions);
    for (const g of grips.sort((a, b) => priority(b.id) - priority(a.id))) {
      if (!g.inputs) continue;
      const keys = Object.keys(g.inputs);
      const group = motions
        .get(g.id)
        ?.drives.map((d) => controlValues(s, g.id, d))
        .find((cs) => keys.length && keys.every((k) => cs.some((c) => controlKey(c.input) === k)));
      const active = group?.filter((c) => keys.includes(controlKey(c.input)));
      if (!active?.length) continue;
      const score = (c: ControlValue) => preference(controlKey(c.input), c.name);
      const item = active.sort((a, b) => score(b) - score(a))[0];
      const {lo, hi} = item.input;
      return {controls: {[g.id]: {[controlKey(item.input)]: sampleValue(item.value, lo, hi, item.step)}}};
    }
  }
  const fixed = grips.find((g) => g.fixed && s.byId.has(g.id));
  if (fixed) return {style: {[fixed.id]: {labelDistance: 18}}};
  const candidates = [...inputs];
  const selected = objects.find((q) => priority(q.id) > 0);
  const drive = selected && pointMotions(s, positions).get(selected.id)?.drives[0];
  const rank = (id: string) =>
    preference(id, inputs.get(id)!.title) + Number(!!drive?.inputs.some((q) => q.owner === "@" && q.field === id)) * 2;
  const param = candidates.sort(([a], [b]) => rank(b) - rank(a))[0];
  if (param && (!selected || rank(param[0]) > 0 || (!isFree(selected) && selected.kind !== "Function"))) {
    const [id, {value, slider}] = param;
    return {parameters: {[id]: sampleValue(value, slider?.lo, slider?.hi, slider?.step)}};
  }
  const linked = new Set(relations(s).map((r) => r.target));
  const point = objects.find((q) => isFree(q) && !linked.has(q.id));
  const fn = objects.find((q) => q.kind === "Function");
  if (point && (priority(point.id) || !fn))
    return {points: {[point.id]: [+(Number(point.positional[0]) + 0.2).toFixed(5), +point.positional[1]]}};
  if (fn && !fn.positional[0].includes("${")) return {functions: {[fn.id]: unquote(fn.positional[0]) + "+0.2"}};
  if (!objects.length) return {functions: {f: {formula: "x^2/3-1", xMin: -3, xMax: 3}}};
  return {labels: {[objects[0].id]: "P"}};
}
