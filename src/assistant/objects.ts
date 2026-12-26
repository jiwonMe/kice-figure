import { t as tr } from "../i18n/index.js";
import {customTool} from "../authoring/custom/compile.js";
import {dial, lensPair, markets, ramp, swingPair, measurement} from "../authoring/custom/examples.js";
import {designRequest, readDesign, readValues, valuesRequest} from "../authoring/custom/generate.js";
import {isLinked, linkedObject, redrawGroup, retune, type LinkedGroup} from "../authoring/custom/object.js";
import {ensure, keys, object} from "../authoring/fields.js";
import type {ToolSpec} from "../authoring/custom/spec.js";
import type {FigureSpec} from "../types.js";
import {assertFigureSchema} from "../validate.js";
import {markPath, node, parent} from "../workspace/figure-path.js";
import {containsLayer, layerLocks} from "../workspace/layer-selection.js";
import {decodeAnswer} from "./decode.js";
import {isEmpty, type EditScope, type PresetFactory, type Proposal} from "./patch.js";
import type {ReferenceInput} from "./protocol.js";
import type {ObjectRequest} from "./object-design.js";

const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\s·,]/gu, "")
    .toLowerCase();
const connected =
  /공통속성|속성(?:을|으로)?(?:추가|연결|조절)|슬라이더|토글|연동|연결된(?:값|요소)|(?:같이|동시에|함께|한번에|한꺼번에)(?:바뀌|변하|조절|조정|움직|변경|바꾸|끄|켜)|(?:조절|조정|변경|바꿀)할?수있(?:게|는)|조절가능|맞춤(?:요소|오브젝트)|reusableobject|slider|linkedobject/;
const wheel = /회전판|돌림판|룰렛|spinner/;
const manual =
  /글꼴|폰트|크기|이동시|가운데로|옮겨|왼쪽으로|오른쪽으로|정렬|선(?:의)?굵기|굵게|얇게|색상|테두리|색으로|라벨(?:을|만)?(?:옮|이동|바꿔)|픽셀|px\b/;
function readyMade(q: string) {
  if (
    wheel.test(q) &&
    !/(?:확률분포|번호표|빨간|파란|윤곽|세칸마다|부채꼴|비율|개씩|두개|두회전판|문자|알파벳|경우의수|또는|주사위|동전|표도|그래프|비교|바늘길이|반시계|기울|가중치|넓이|색상|속성추가)/.test(
      q,
    )
  ) {
    const range = q.match(/(\d+)칸?(?:[~∼–-]|부터|에서)(\d+)칸/);
    if (!range) return dial;
    const min = Number(range[1]),
      max = Number(range[2]);
    if (min >= 3 && min < max && max <= 16) {
      const preset = structuredClone(dial);
      Object.assign(preset.elements.count.props!, {min, max});
      preset.state.n = Math.min(max, Math.max(min, Number(preset.state.n)));
      return preset;
    }
  }
  if (
    /(?:측정(?:자료|값)|실험(?:자료|결과)|원자료).{0,18}표(?:와|랑|및|하고).{0,20}(?:그래프|산점도)|(?:그래프|산점도)와측정(?:자료|값)표/.test(
      q,
    ) &&
    !/(?:막대|원그래프|추세선|오차막대|회귀|누적|이중축|주상도|지도)/.test(q)
  )
    return measurement;
  if (/장치와광선비교|렌즈비교/.test(q) && !/(?:초점거리|초점이|두렌즈|초점이다른)/.test(q)) return lensPair;
  if (/수요공급(?:의)?이동비교/.test(q) && !/(?:감소|각각|기울기|함수|\d)/.test(q)) return markets;
  if (
    /두(?:단)?진자(?:의)?(?:최대각|진폭|각도)?비교|(?:단)?진자두개.{0,12}비교/.test(q) &&
    !/(?:높이|길이(?:가)?다른|질량|주기|속도|궤적|에너지|역학적|힘의|그래프)/.test(q) &&
    [...q.matchAll(/(\d+(?:\.\d+)?)(?:도|°)/g)].every(([, a]) => +a >= 15 && +a <= 65 && Number.isInteger(+a))
  )
    return swingPair;
  if (/두물체의운동비교/.test(q) && !/(?:충돌|이동거리|위치|가속도|각각|\d)/.test(q)) return ramp;
}
function isValueChange(spec: ToolSpec, q: string) {
  if (manual.test(q)) return false;
  if (
    Object.values(spec.elements).some((n) => n.type === "observations") &&
    /(?:산점도|계단|꺾은선|가려|가리|빈칸|계열|셀|자료점|표만|그래프만|원자료|데이터|측정값|[a-d]\d+)/.test(q)
  )
    return true;
  if (/칸|바늘|첫번호|시작번호|음영/.test(q) && spec.elements.disk?.type === "Radial") return true;
  if (/공통속성|슬라이더|입력값|속성값|눈금|초점표시|이동폭|가속시간|속력|물체거리|표시해|숨겨|끄고|켜줘/.test(q))
    return true;
  return Object.values(spec.elements).some((n) => {
    const label = n.props?.label;
    if (typeof label !== "string") return false;
    const term = normalize(label).replace(/[（(].*$/u, "");
    return term.length >= 2 && q.includes(term);
  });
}
function target(doc: FigureSpec, scope: EditScope) {
  const id =
    scope.selected?.length === 1
      ? scope.selected[0]
      : !scope.selected?.length && doc.marks?.length === 1
        ? "0"
        : undefined;
  if (!id) return;
  const mark = node(doc, id);
  if (isLinked(mark)) return {mark, id};
}

type Context = {
  task: string;
  doc: FigureSpec;
  scope: EditScope;
  focus?: string[];
  references?: ReferenceInput[];
  create?: PresetFactory;
  attachments?: string[];
  image?: string;
  review?: boolean;
  feedback?: string;
};
type Action = {request: ObjectRequest; apply: (text: string) => Proposal | undefined; review: boolean};
function checkTarget(doc: FigureSpec, id: string, scope: EditScope) {
  for (const k of new Set([...layerLocks(doc), ...(scope.hidden ?? [])]))
    ensure(
      !containsLayer(id, k) && !containsLayer(k, id),
      tr('선택한 그룹에 잠기거나 숨겨진 요소가 있습니다. 표시 상태와 잠금을 확인하세요.'),
    );
}

function reviewFields(spec: ToolSpec) {
  const paths: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(spec.state)) if (!Array.isArray(value)) paths["/state/" + key] = value;
  for (const [id, n] of Object.entries(spec.elements)) {
    if (
      !n.props ||
      !["Text", "Circle", "Rect", "Group", "Arrow", "Line", "Dimension", "Radial", "Angle"].includes(n.type)
    )
      continue;
    for (const k of ["x", "y", "dx", "dy", "fontSize"]) {
      const value = n.props[k];
      if (typeof value === "number") paths["/elements/" + id + "/props/" + k] = value;
    }
  }
  return paths;
}
/** A normal insert or manual mark edit keeps its ordinary prompt. Use a short
 * field-only request when an existing object already provides the controls. */
export function objectTurn(ctx: Context): Action | undefined {
  const {task, doc, scope, create, attachments, image, feedback, review} = ctx;
  const q = normalize(task);
  const preferred =
    !scope.selected?.length && ctx.focus?.length && !/모든|전부|전체|다른|둘다/.test(q)
      ? {...scope, selected: ctx.focus}
      : scope;
  const selected = target(doc, preferred);
  const blank = isEmpty(doc) && !scope.selected?.length;
  // Preserve the numbered dial shortcut. A classroom wheel or a labelled
  // sector is a native editable mark and may share the page with a table.
  if (!selected && wheel.test(q) && /examspinner|문구|문장|조건|지시|소득|지출|교사|선생님|칠판|수업|이자|배당금|보험료|받으세요|납부|수취|지급/.test(q)) return;
  if (!selected && !blank) return;
  if (!selected && /기출(?:을|의)?(?:수정|복원|찾)|그대로재현|지도|세력도|환핀대전/.test(q)) return;
  const references =
    ctx.references?.filter(
      (e) => e.image && (e.id === "user-original" || attachments?.length || /참고|기출/.test(q)),
    ) ?? [];
  const fresh = blank && !attachments?.length && !references.length ? readyMade(q) : undefined;
  const revise = review || (connected.test(q) && /(?:추가|구성|만들|생성|설계|연동|연결|재배치|바꿀수)/.test(q));
  const valueOnly = fresh !== undefined || !!(selected && !revise && isValueChange(selected.mark.parameters.spec, q));
  if (!valueOnly && !review && !connected.test(q) && !(blank && wheel.test(q))) return;
  if (selected) checkTarget(doc, selected.id, scope);
  const spec = fresh ?? selected?.mark.parameters.spec;
  const t = (valueOnly || review) && spec ? customTool(spec, "user:object", create) : undefined;
  const request = t
    ? valuesRequest(task, t, t.spec.state, attachments)
    : designRequest(task, {
        current: selected?.mark.parameters.spec,
        create,
        attachments: [...(attachments ?? []), ...references.map((e) => e.image!)].slice(0, 4),
        image: selected ? image : undefined,
      });
  const paths = review && spec ? reviewFields(spec) : undefined;
  if (paths) {
    request.mode = "review";
    request.image = image;
    request.current = JSON.stringify(paths);
    request.guidance = "Visual review. Only the listed properties can change. " + request.guidance;
  }
  const notes = [
    references.length &&
      "Use the attached exam figures for print conventions only. Keep the author's numbers and required labels.",
    feedback,
  ].filter(Boolean);
  if (notes.length) request.guidance = (request.guidance + "\n" + notes.join("\n")).slice(0, 22000);
  function apply(text: string): Proposal | undefined {
    const result = decodeAnswer(text);
    if (paths) {
      if (object(result) && result.done === true && result.edits === undefined) return;
      keys(result, ["done", "edits"], tr('그림 검토'));
      ensure(Array.isArray(result.edits) && result.edits.length <= 12, tr('한 번에 12개 이내의 값을 수정하세요.'));
      if (!result.edits.length) return;
      for (const edit of result.edits) {
        keys(edit, ["path", "value"], tr('검토한 속성'));
        ensure(
          typeof edit.path === "string" &&
            Object.hasOwn(paths, edit.path) &&
            typeof edit.value === typeof paths[edit.path],
          tr('그림에 표시된 속성만 같은 형식으로 수정할 수 있습니다.'),
        );
      }
    }
    let mark: LinkedGroup;
    let width = 0,
      height = 0,
      checks: string[] = [],
      warnings: string[] = [];
    const values = t && !review ? readValues(text, t) : undefined;
    if (selected) {
      const res = values
        ? retune(selected.mark, values, create)
        : redrawGroup(selected.mark, readDesign(text, spec), create);
      mark = res.mark;
      checks = res.checks ?? [];
      warnings = res.warnings ?? [];
      if (JSON.stringify(mark) === JSON.stringify(selected.mark)) return;
    } else {
      const source = t && values ? {...t.spec, state: {...t.spec.state, ...values}} : readDesign(text);
      ensure(Object.keys(source.state).length, tr('함께 바꿀 속성을 지정해 주세요.'));
      const res = linkedObject(source, undefined, undefined, create);
      mark = res.mark;
      width = res.width;
      height = res.height;
      checks = res.checks ?? [];
      warnings = res.warnings ?? [];
      mark.encode = {update: {x: {value: 13}, y: {value: 13}}};
    }
    const def = mark.parameters.spec;
    const path = selected ? "/" + markPath(selected.id).join("/") : "/marks/0";
    const next: FigureSpec = selected
      ? structuredClone(doc)
      : {
          figureVersion: 1,
          typography: doc.typography ?? "kice-print",
          page: {width: width + 26, height: height + 26},
          marks: [mark],
        };
    if (selected) {
      const index = Number(selected.id.split(".").at(-1));
      node(next, parent(selected.id)).marks[index] = mark;
    }
    const changed = Object.keys(values ?? {})
      .map((k) => t?.fields[k]?.label)
      .filter(Boolean);
    const name = mark.name || def.title;
    const summary = selected
      ? changed.length
        ? tr('{0} 속성을 반영했습니다.', changed.join(", "))
        : tr('{0} 구성을 수정했습니다.', name)
      : tr('‘{0}’ 요소를 만들었습니다. 선택하면 공통 속성에서 값을 바꿀 수 있습니다.', name);
    return {
      doc: assertFigureSchema(next),
      changes: [{op: selected ? "replace" : "add", path}],
      summary,
      work: {checks, warnings, names: [name], plan: {columns: 1, panels: [{tool: "user:object", args: def.state}]}},
    };
  }
  return {request, apply, review: !selected || !valueOnly};
}
