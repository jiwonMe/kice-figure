import { t } from "../i18n/index.js";
import {positionPortrait} from "./portraits.js";
import type {ExamPresenterMark} from "../diagrams/presenter/types.js";
import type {Creation} from "./creation.js";
import {compose, type RecordOfWork} from "../authoring/compose.js";
import {resolveProfileWind} from "./profile.js";
import type {TerrainProfileMark} from "../earth/profile/types.js";
import {shiftSource} from "./seismic.js";
import {syncPlotLinks} from "../charts/plot-links.js";
import type {SignalPlotMark} from "../charts/signal-types.js";
import {developSurveys} from "../earth/isoline/open.js";
import {writeGridSlot} from "./grid-cell.js";
import type {GridMapMark} from "../maps/grid/types.js";
import {applyGrid} from "../earth/isoline/grid.js";
import type {IsolineMapMark} from "../earth/isoline/types.js";
import type {PointAttachments} from "./math-attachments.js";
import type {Locations} from "./math-branches.js";
import type {Positions} from "../math/relations/locus.js";
import type {MathDiagramMark} from "../math/types.js";
import {movement, type MathOperation} from "./math-movement.js";
import {editMath} from "./math.js";
import {normalizeNative} from "./fields.js";
import {canonicalPath, decodeAnswer} from "./decode.js";
import {assertFigureSchema} from "../validate.js";
import {node, markPath, type RecordNode} from "../workspace/figure-path.js";
import {layerLocks} from "../workspace/layer-selection.js";
import type {FigureSpec} from "../types.js";

export type EditScope = {
  creation?: Creation;
  selected?: string[];
  hidden?: Set<string>;
  mathMotion?: (mark: MathDiagramMark, operation: MathOperation, path?: string) => Promise<string>;
  mathBranches?: (mark: MathDiagramMark, path: string) => Locations | undefined;
  mathAttachments?: (mark: MathDiagramMark, path: string) => PointAttachments | undefined;
  mathPositions?: (mark: MathDiagramMark) => Positions | undefined;
};
export type StepChange = {op: "add" | "replace" | "remove"; path: string; value?: unknown};
export type Proposal = {work?: RecordOfWork; doc: FigureSpec; summary: string; changes: StepChange[]; base?: string};
export type Result = {
  compose?: unknown;
  summary: string;
  patch: StepChange[];
  figure?: unknown;
  base?: string;
  done: boolean;
};
const object = (v: unknown): v is RecordNode => !!v && typeof v === "object" && !Array.isArray(v);
const dangerous = new Set(["__proto__", "prototype", "constructor"]);
const readonly = new Set([
  "url",
  "href",
  "on",
  "events",
  "signal",
  "signals",
  "expr",
  "test",
  "transform",
  "usermeta",
  "locked",
  "parameters",
  "init",
  "handler",
]);
const roots = new Set([
  "marks",
  "page",
  "background",
  "data",
  "scales",
  "axes",
  "legends",
  "title",
  "typography",
  "width",
  "height",
]);
const badText = /(?:javascript:|data:[\w+.-]+\/|url\s*\(|https?:\/\/|<\/?(?:script|iframe|svg)\b)/i;
function examine(v: unknown, depth = 0) {
  if (depth > 42) throw Error(t('도판의 중첩 단계가 너무 많습니다.'));
  if (typeof v === "string" && (v.length > 24000 || badText.test(v)))
    throw Error(t('그림에 외부 자료나 실행 코드를 추가할 수 없습니다.'));
  if (typeof v === "number" && (!Number.isFinite(v) || Math.abs(v) > 1e12)) throw Error(t('숫자 범위를 확인하세요.'));
  if (!v || typeof v !== "object") return;
  if (object(v) && v.type === "image") throw Error(t('새 도판에는 편집할 수 있는 도형을 사용하세요.'));
  if (Array.isArray(v) && v.length > 6000) throw Error(t('한 배열의 항목 수가 너무 많습니다.'));
  for (const [key, value] of Object.entries(v)) {
    if (dangerous.has(key) || readonly.has(key)) throw Error(t('{0} 값을 변경할 수 없습니다.', key));
    examine(value, depth + 1);
  }
}
function pointer(raw: string) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.length > 550 || /~(?![01])/.test(raw))
    throw Error(t('수정 위치는 /marks/0/x 같은 JSON Pointer로 지정하세요.'));
  const parts = raw
    .slice(1)
    .split("/")
    .map((k) => k.replaceAll("~1", "/").replaceAll("~0", "~"));
  if (!roots.has(parts[0]) || parts.length > 40 || parts.some((k) => !k || readonly.has(k) || dangerous.has(k)))
    throw Error(t('수정할 수 없는 위치입니다. {0}', raw));
  return parts;
}
function arrayKey(k: string, len: number, add: boolean) {
  if (add && k === "-") return len;
  if (!/^(0|[1-9]\d*)$/.test(k) || Number(k) >= len + Number(add)) throw Error(t('배열 위치를 찾을 수 없습니다. {0}', k));
  return Number(k);
}
function step(raw: unknown, index: number): StepChange {
  const path = object(raw) ? canonicalPath(raw.path) : undefined;
  if (
    !object(raw) ||
    !["add", "remove", "replace"].includes(raw.op) ||
    typeof path !== "string" ||
    (raw.op !== "remove" && !Object.hasOwn(raw, "value"))
  )
    throw Error(t('{0}번째 수정에 op, path와 필요한 value가 있어야 합니다.', index + 1));
  return {op: raw.op, path, ...(raw.op !== "remove" ? {value: raw.value} : {})};
}
export function parseResult(text: string): Result {
  let obj = decodeAnswer(text);
  if (typeof obj === "string" && /^[\[{]/.test(obj.trim())) obj = decodeAnswer(obj);
  if (Array.isArray(obj)) obj = {patch: obj};
  if (!object(obj)) throw Error(t('도판 수정 응답은 JSON 객체여야 합니다.'));
  if (Array.isArray(obj.panels) && !obj.panels.length && obj.done === true && !obj.patch) obj = {summary: obj.summary, done: true, patch: []};
  else if (obj.tool && !obj.compose && !obj.patch && !obj.base && !obj.figure){
    const {summary,done,...call}=obj;
    obj={summary,done,compose:{panels:[call]}};
  }else if(obj.panels && !obj.compose && !obj.patch&&!obj.base&&!obj.figure){
    const {summary,done,...layout}=obj;
    obj={summary,done,compose:layout};
  }
  else if (obj.figureVersion === 1) obj = {figure: obj};
  else if (obj.op && obj.path && !obj.patch) obj = {patch: [obj]};
  else if (!obj.patch && !obj.operations && !obj.base && !obj.figure) {
    if (Array.isArray(obj.marks)) {
      const {summary, done, ...figure} = obj;
      obj = {summary, done, figure};
    } else if (obj.preset || obj.mark) {
      const {summary, done, ...rest} = obj;
      obj = {summary, done, patch: [{op: "add", path: "/marks/-", value: obj.mark ?? rest}]};
    }
  }
  const data = obj as RecordNode;
  let patch = data.patch ?? data.operations ?? [];
  if (typeof patch === "string") patch = decodeAnswer(patch);
  if (object(patch) && patch.op && patch.path) patch = [patch];
  if (!Array.isArray(patch) || patch.length > 160) throw Error(t('수정 명령은 최대 160개의 배열로 작성하세요.'));
  const base = typeof data.base === "string" && data.base ? data.base : undefined;
  if (data.figure && base) throw Error(t('figure와 base 중 하나만 지정하세요.'));
  if(data.compose!==undefined&&patch.length)throw Error(t('창작 원고와 수정 명령은 한 번에 적용할 수 없습니다.'));
  if(data.compose!==undefined&&(base||data.figure))throw Error(t('문항 조건과 base 또는 figure는 한 번에 사용할 수 없습니다.'));
  if (!patch.length && !data.figure && !base && data.compose===undefined && data.done !== true)
    throw Error(t('변경안이 없습니다. 도판 수정 명령을 보내세요.'));
  const summary = typeof data.summary === "string" ? data.summary.trim().slice(0, 360) : "";
  return {patch: patch.map(step), figure: data.figure, base, summary, done: data.done === true,...(data.compose!==undefined&&{compose:data.compose})};
}

/** Emit ordinary editable marks for the short forms in the model contract. */
export type PresetFactory = (key: string, at?: {x: number; y: number}, page?: FigureSpec["page"]) => unknown;
type MathTask = {mark: MathDiagramMark; operation: MathOperation; path?: string};
type StageMath = (mark: MathDiagramMark, recipe: RecordNode, path?: string) => void;
const inlineMath: StageMath = (mark, recipe) => {
  mark.dsl = editMath(mark.dsl, recipe);
};
export function expandMark(raw: unknown, create?: PresetFactory, page?: FigureSpec["page"], stage = inlineMath): unknown {
  if (!object(raw)) return raw;
  if (Object.hasOwn(raw, "preset")) {
    const {preset, at, set} = raw;
    if (typeof preset !== "string" || !create) throw Error(t('사용 가능한 전용 요소 이름을 확인하세요.'));
    if (at !== undefined && (!object(at) || !Number.isFinite(at.x) || !Number.isFinite(at.y)))
      throw Error(t('요소 삽입 위치의 x, y를 숫자로 지정하세요.'));
    if (set !== undefined && (!object(set) || Object.hasOwn(set, "type") || Object.hasOwn(set, "marks")))
      throw Error(t('set에는 변경할 전용 요소의 속성만 지정하세요.'));
    if (Object.keys(raw).some((k) => !["preset", "at", "set"].includes(k)))
      throw Error(t('preset, at, set만 쓸 수 있습니다. 덮어쓸 속성은 set에 넣으세요.'));
    const value = create(preset, at, page);
    if (!object(value)) throw Error(t('에디터에 등록된 전용 요소를 선택하세요. {0}', preset));
    const mark = {...structuredClone(value), ...set};
    if (value.type === "examPresenter" && set) positionPortrait(value as ExamPresenterMark, mark, set);
    if (value.type === "isolineMap" && object(set?.grid) && set?.lines == null) {
      // Expand the compact observation matrix locally. Requiring a valid
      // frame and sheet first also bounds work on model-generated inputs.
      if (value.grid && value.grid.geo) mark.grid = {...value.grid, ...set.grid, geo: value.grid.geo};
      const checked = assertFigureSchema({figureVersion: 1, marks: [mark]}).marks![0] as IsolineMapMark;
      return applyGrid(checked, checked.grid!, "replace").next;
    }
    if ((value.type === "seismicSection" || value.type === "seismicMap") && Object.hasOwn(mark,"source")){
      const {source,...shape}=mark;
      return shiftSource(shape,source);
    }
    if (value.type === "mathDiagram" && object(set?.dsl)) {
      mark.dsl = value.dsl;
      stage(mark, set.dsl);
    }
    return mark;
  }
  const {type, name, ...fields} = raw;
  if (type === "group" && Array.isArray(fields.marks))
    return {...raw, marks: fields.marks.map((v) => expandMark(v, create, page, stage))};
  if (raw.encode || !["rect", "rule", "text", "circle", "symbol", "arrow"].includes(type)) return raw;
  if (type === "arrow") {
    const {x, y, x2, y2, ...rest} = fields;
    return {
      type: "drawingGuide",
      name: name ?? "화살표",
      x: 0,
      y: 0,
      guides: [{kind: "arrow", from: {x, y}, to: {x: x2, y: y2}, ...rest}],
    };
  }
  const kind = type === "circle" ? "symbol" : type;
  const attrs: RecordNode =
    kind === "text"
      ? {fontSize: 18, align: "center", baseline: "middle", fill: "#171717"}
      : kind === "rule"
        ? {stroke: "black", strokeWidth: 1.4}
        : {stroke: "black", strokeWidth: 1.25, fill: "white"};
  if (type === "circle") {
    attrs.size = 4 * (fields.radius ?? fields.r ?? 8) ** 2;
    attrs.shape = "circle";
    delete fields.radius;
    delete fields.r;
  }
  const update = Object.fromEntries(Object.entries({...attrs, ...fields}).map(([key, value]) => [key, {value}]));
  return {type: kind, ...(name ? {name} : {}), encode: {update}};
}
function applyStep(
  doc: FigureSpec,
  change: StepChange,
  scope: EditScope,
  sheets: Set<RecordNode>,
  charts: Map<RecordNode, SignalPlotMark>,
  stage: StageMath,
  create?: PresetFactory,
) {
  const {path, op} = change;
  const parts = pointer(path);
  const add = op === "add";
  if (
    scope.selected?.length &&
    !scope.selected.some((id) => {
      const prefix = markPath(id).map(String);
      return prefix.every((key, i) => parts[i] === key) && (parts.length > prefix.length || op === "replace");
    })
  )
    throw Error(t('선택한 레이어 내부만 변경할 수 있습니다. {0}', path));
  let cur: RecordNode = doc;
  for (const [i,key] of parts.slice(0, -1).entries()) {
    if(cur?.type==="terrainProfile"&&key==="points")resolveProfileWind(cur as TerrainProfileMark,parts.slice(i),op);
    if (cur?.type === "gridMap" && key === "panels" && parts.length-i===5) {
      const value = op==="remove" ? "" : change.value;
      examine(value);
      if(writeGridSlot(cur as GridMapMark,parts.slice(i),value))return;
    }
    if (!cur || typeof cur !== "object" || !Object.hasOwn(cur, key)) throw Error(t('상위 항목이 없습니다. {0}', path));
    if (key === "grid" && cur.type === "isolineMap") sheets.add(cur);
    if (cur.type === "signalPlot" && !charts.has(cur)) charts.set(cur, structuredClone(cur) as SignalPlotMark);
    cur = cur[key];
  }
  let key = parts.at(-1)!;
  if (key === "grid" && cur?.type === "isolineMap") sheets.add(cur);
  if(key==="source"&&(cur?.type==="seismicMap"||cur?.type==="seismicSection")&&op!=="remove"){
    examine(change.value);
    Object.assign(cur,shiftSource(cur,change.value));
    return;
  }
  if (
    op === "replace" &&
    object(cur) &&
    ["text", "symbol", "rect", "rule", "line", "area"].includes(cur.type) &&
    !Object.hasOwn(cur, key) &&
    object(cur.encode?.update) &&
    Object.hasOwn(cur.encode.update, key) &&
    object(cur.encode.update[key]) &&
    Object.hasOwn(cur.encode.update[key], "value") &&
    (typeof change.value === "string" || typeof change.value === "number" || typeof change.value === "boolean")
  ) {
    // A scalar property from a recognized shorthand is an existing Vega channel.
    cur = cur.encode.update[key];
    change.path = path.slice(0, path.lastIndexOf("/")) + "/encode/update/" + key + "/value";
    key = "value";
  } else if (op === "replace" && object(cur) && Object.hasOwn(cur, key) && object(cur[key])) {
    if (
      ["label", "title", "text", "caption"].includes(key) &&
      typeof change.value === "string" &&
      typeof cur[key].text === "string"
    ) {
      cur = cur[key];
      key = "text";
      change.path += "/text";
    } else if (
      parts.at(-3) === "encode" &&
      Object.hasOwn(cur[key], "value") &&
      !object(change.value) &&
      !Array.isArray(change.value)
    ) {
      cur = cur[key];
      key = "value";
      change.path += "/value";
    }
  }
  if (!cur || typeof cur !== "object" || (!add && !Object.hasOwn(cur, key)))
    throw Error(t('해당 경로가 없습니다. {0}', path));
  let value = change.value;
  if (op !== "remove") {
    examine(value);
    if (key === "dsl" && cur.type === "mathDiagram" && typeof cur.dsl === "string" && object(value))
      return stage(cur as MathDiagramMark, value, path);
    if (parts.at(-2) === "marks") value = expandMark(value, create, doc.page, stage);
    if (key === "marks" && Array.isArray(value)) value = value.map((v) => expandMark(v, create, doc.page, stage));
    if (key === "type" && value === "image") throw Error(t('새 도판은 벡터 도형으로 작성하세요.'));
  }
  if (Array.isArray(cur)) {
    const index = arrayKey(key, cur.length, add);
    if (op === "remove") cur.splice(index, 1);
    else cur.splice(index, add ? 0 : 1, value);
  } else if (op === "remove") delete cur[key];
  else cur[key] = value;
}

export function isEmpty(doc: FigureSpec) {
  return (
    !doc.marks?.length &&
    !doc.data?.length &&
    !doc.axes?.length &&
    !doc.legends?.length &&
    !doc.scales?.length &&
    !doc.title
  );
}
function validateDraft(candidate: unknown) {
  try {
    return assertFigureSchema(candidate);
  } catch (e) {
    // Retain strict validation as the final gate after any local conversion.
    if (!object(candidate) || !Array.isArray(candidate.marks) || !normalizeNative(candidate.marks)) throw e;
    return assertFigureSchema(candidate);
  }
}
// Keep the identity of each plate, not its layer index. Removing an
// unrelated sibling or an unlocked note must still be possible.
function protectedNotes(doc: FigureSpec) {
  const states = new Map<RecordNode, string>();
  function visit(marks: RecordNode[]) {
    for (const mark of marks) {
      if (mark.type === "group") visit(mark.marks ?? []);
      if (mark.type === "bitmapPlate") {
        const fixed = mark.notes.filter((n: RecordNode) => n.locked || n.hidden);
        if (fixed.length) states.set(mark, JSON.stringify(fixed));
      }
    }
  }
  visit(doc.marks ?? []);
  return states;
}
// The same checked steps are used for synchronous examples and live edits.
// Pause only for a geometric solve. A later step must see the solved source.
export function applyResult(
  doc: FigureSpec,
  reply: Result,
  scope: EditScope = {},
  refs = new Map<string, FigureSpec>(),
  create?: PresetFactory,
): Proposal {
  const result = draft(doc, reply, scope, refs, create, false).next();
  if (!result.done) throw Error(t('점 이동에는 작도 엔진이 필요합니다.'));
  return result.value;
}
export async function applyResolvedResult(...args: Parameters<typeof applyResult>): Promise<Proposal> {
  const [doc, reply, scope = {}, refs = new Map<string, FigureSpec>(), create] = args;
  const solve = scope.mathMotion;
  if (!solve) return applyResult(...args);
  const steps = draft(doc, reply, scope, refs, create, true);
  let step = steps.next();
  while (!step.done) {
    const {mark, operation, path} = step.value;
    let dsl: string;
    try {
      dsl = await solve({...mark}, operation, path);
    } catch (error) {
      step = steps.throw(error);
      continue;
    }
    step = steps.next(dsl);
  }
  return step.value;
}

function* draft(
  doc: FigureSpec,
  reply: Result,
  scope: EditScope,
  refs: Map<string, FigureSpec>,
  create: PresetFactory | undefined,
  resolve: boolean,
): Generator<MathTask, Proposal, string> {
  const tasks: MathTask[] = [];
  const stage: StageMath = (mark, raw, path) => {
    const {move, ...recipe} = raw;
    if (recipe.attach !== undefined && move !== undefined)
      throw Error(t('점을 연결할 때는 위치를 동시에 옮길 수 없습니다.'));
    const operation = movement(recipe.hold, move);
    if (move !== undefined && !resolve) throw Error(t('점 이동에는 작도 엔진이 필요합니다.'));
    mark.dsl = editMath(
      mark.dsl,
      recipe,
      path ? scope.mathPositions?.(mark) : undefined,
      path ? scope.mathBranches?.(mark, path) : undefined,
      path ? scope.mathAttachments?.(mark, path) : undefined,
    );
    if (operation && resolve) tasks.push({mark, operation, path});
  };
  function* flush(): Generator<MathTask, void, string> {
    for (const task of tasks) {
      assertFigureSchema({figureVersion: 1, marks: [task.mark]});
      task.mark.dsl = yield task;
    }
    tasks.length = 0;
  }
  const {base, summary} = reply;
  const changes = structuredClone(reply.patch);
  let next = structuredClone(doc);
  const creating = scope.creation && isEmpty(doc) ? scope.creation : undefined;
  if (creating && (base || reply.figure))
    throw Error(t('창작 문항은 요청한 조건에 맞춰 새 요소로 구성하세요.'));
  if (creating?.exclusive && reply.compose === undefined) throw Error(t('문항의 조건에 맞춰 요소를 구성하세요.'));
  let work: RecordOfWork | undefined;
  if (base || reply.figure || reply.compose !== undefined) {
    if (!isEmpty(doc) || scope.selected?.length) throw Error(t('기존 도판에서는 전체 교체 대신 patch로 수정하세요.'));
    if (reply.compose !== undefined) {
      examine(reply.compose);
      const original = compose(reply.compose);
      if (creating?.exclusive && original.work.plan.panels.some((p) => !creating.tools.includes(p.tool)))
        throw Error(t('선택한 창작 문항에 지정된 요소만 사용할 수 있습니다.'));
      next = original.doc;
      work = original.work;
    } else if (base) {
      const sample = refs.get(base);
      if (!sample) throw Error(t('참고 목록에 있는 편집 가능한 도판 ID를 사용하세요.'));
      next = structuredClone(sample);
    } else {
      const f = structuredClone(reply.figure);
      examine(f);
      if (!object(f) || !Array.isArray(f.marks)) throw Error(t('새 도판에는 marks 배열이 필요합니다.'));
      next = validateDraft({
        figureVersion: 1,
        ...(!f.page && !f.width ? {page: doc.page} : {}),
        ...f,
        marks: f.marks.map((v) => expandMark(v, create, f.page ?? doc.page, stage)),
      });
    }
  }
  yield* flush();
  next.marks ??= [];
  const charts = new Map<RecordNode, SignalPlotMark>();
  const fixed = protectedNotes(next);
  const sheets = new Set<RecordNode>();
  for (const [index, item] of changes.entries()) {
    try {
      applyStep(next, item, scope, sheets, charts, stage, create);
      yield* flush();
    } catch (e) {
      const message = e instanceof Error ? e.message : t('변경할 수 없습니다.');
      throw Error(
        t('{0}번째 수정 · {1}{2}', index +
          1, message, (message.includes(item.path) ? "" : " (" + item.path.slice(0, 110) + ")")),
      );
    }
  }
  // A patch can change many cells, including the shape of the matrix.
  // Rebuild once from the completed sheet, preserving freehand contours.
  for (const mark of sheets) {
    if (mark.type !== "isolineMap" || !mark.grid) continue;
    const field = assertFigureSchema({figureVersion: 1, marks: [mark]}).marks![0] as IsolineMapMark;
    Object.assign(mark, applyGrid(field, field.grid!).next);
  }
  // Track the actual chart across layer insertions, removals and moves, including
  // a preset added and then adjusted within this same proposal.
  const checked = validateDraft(next);
  function resolvePlots(marks: FigureSpec["marks"]) {
    for (const m of marks ?? []) {
      if (m.type === "group") resolvePlots(m.marks);
      if (m.type !== "signalPlot") continue;
      const before = charts.get(m);
      const linked = syncPlotLinks(m, before);
      if (linked !== m) Object.assign(m, linked);
    }
  }
  resolvePlots(checked.marks);
  const out = developSurveys(checked);
  const page = out.page;
  if (page && [page.width, page.height].some((x) => x <= 0 || x > 8192))
    throw Error(t('아트보드 한 변은 8192 이내로 지정하세요.'));
  if ((out.marks?.length ?? 0) > Math.max(350, doc.marks?.length ?? 0))
    throw Error(t('너무 많은 레이어입니다. 관련 요소를 하나의 과학 오브젝트로 구성하세요.'));
  for (const id of new Set([...layerLocks(doc), ...(scope.hidden ?? [])])) {
    if (JSON.stringify(node(out, id)) !== JSON.stringify(node(doc, id)))
      throw Error(t('잠겼거나 숨겨진 레이어를 수정하거나 순서를 바꿀 수 없습니다. {0}', id));
  }
  if (fixed.size) {
    const current = protectedNotes(out);
    for (const [plate, notes] of fixed)
      if (current.get(plate) !== notes) throw Error(t('잠그거나 숨긴 삽화 주석은 수정하거나 삭제할 수 없습니다.'));
  }
  if (isEmpty(out) && isEmpty(doc)) throw Error(t('빈 아트보드입니다. 새 요소를 추가하세요.'));
  if (JSON.stringify(out) === JSON.stringify(doc))
    throw Error(t('수정 전후가 같습니다. 확인이 끝났다면 done을 true로 보내세요.'));
  return {doc: out, summary, changes, base, ...(work && {work})};
}
