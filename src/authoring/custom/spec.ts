import { t as tr } from "../../i18n/index.js";
import {authorTool} from "../catalog.js";
import {ensure, keys, object, shortText, type Fields} from "../fields.js";
import {subjects, type Subject, type Call} from "../model.js";
import {identifier} from "./binding.js";
import {isControl, readControl} from "./controls.js";

export type Node = {
  type: string;
  props?: Record<string, unknown>;
  children?: string[];
  caption?: unknown;
  visible?: unknown;
  repeat?: unknown;
};
export type ToolSpec = {
  version: 1;
  title: string;
  subject: Subject;
  description?: string;
  root: string;
  state: Call["args"];
  computed?: Record<string, unknown>;
  elements: Record<string, Node>;
};
export type Form = {spec: ToolSpec; fields: Fields; controls: Record<string, string>};
export const layers = [
  "Text",
  "Circle",
  "Rect",
  "Line",
  "Arrow",
  "Dimension",
  "Spring",
  "Angle",
  "Path",
  "Polygon",
  "Group",
  "Preset",
  "Radial",
];
export const maxSource = 68000;
export function inspectJson(value: unknown) {
  let count = 0;
  const visit = (v: unknown, depth: number) => {
    ensure(++count <= 7000 && depth <= 22, tr('요소가 너무 복잡합니다. 요소나 중첩을 줄여 주세요.'));
    if (typeof v === "string") {
      ensure(
        v.length <= 1500 &&
          !/[\x00-\x08\x0b\x0c\x0e-\x1f]|(?:https?:\/\/|javascript:|data:|url\s*\(|<\/?(?:svg|script|iframe)\b)/i.test(
            v,
          ),
        tr('텍스트에 외부 링크나 실행 코드, 긴 문자열을 쓸 수 없습니다.'),
      );
      return;
    }
    if (typeof v === "number") {
      ensure(Number.isFinite(v) && Math.abs(v) <= 1000000, tr('입력값은 절댓값 100만 이하의 수로 지정하세요.'));
      return;
    }
    if (typeof v === "boolean" || v === null) return;
    if (Array.isArray(v)) {
      ensure(v.length <= 400, tr('한 목록은 400개 이하로 입력하세요.'));
      for (const item of v) visit(item, depth + 1);
      return;
    }
    ensure(object(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v)), tr('JSON 값만 넣을 수 있습니다.'));
    for (const [key, val] of Object.entries(v)) {
      ensure(
        !["__proto__", "prototype", "constructor"].includes(key) && key.length <= 120,
        tr('사용할 수 없는 속성 이름입니다.'),
      );
      visit(val, depth + 1);
    }
  };
  visit(value, 0);
  ensure(JSON.stringify(value).length <= maxSource, tr('요소 명세의 길이는 68,000자까지입니다.'));
}

function element(v: unknown, id: string): Node {
  // Some models put the binding on the input itself. Normalize only
  // unambiguous direct paths. readControl still validates the path and key.
  if (object(v) && typeof v.type === "string" && isControl(v.type) && "statePath" in v) {
    const {statePath, ...rest} = v;
    const props = rest.props ?? {};
    ensure(object(props) && typeof statePath === "string", tr('{0}의 연결을 확인하세요.', id));
    if (object(props.value)) {
      ensure(
        (props.value.$bindState ?? props.value.$state) === statePath,
        tr('{0}에 서로 다른 두 속성이 연결되어 있습니다.', id),
      );
    } else {
      ensure(props.value === undefined, tr('{0}에 값과 연결이 동시에 있습니다.', id));
      rest.props = {...props, value: {$bindState: statePath}};
    }
    v = rest;
  }
  keys(v, ["type", "props", "children", "caption", "visible", "repeat"], id);
  ensure(typeof v.type === "string" && v.type.length <= 60, tr('{0}의 type을 지정하세요.', id));
  ensure(v.props === undefined || object(v.props), tr('{0} 속성은 객체로 입력하세요.', id));
  ensure(
    v.children === undefined || (Array.isArray(v.children) && v.children.every((k) => typeof k === "string")),
    tr('{0}에 연결할 요소 이름을 목록으로 입력하세요.', id),
  );
  return v as Node;
}

export function readSpec(raw: unknown): Form {
  inspectJson(raw);
  keys(raw, ["version", "title", "subject", "description", "root", "elements", "state", "computed"], "요소");
  ensure(raw.version === undefined || raw.version === 1, tr('이 요소의 버전을 지원하지 않습니다.'));
  const title = shortText("요소 이름", "", 50, 1).read(raw.title);
  const description = shortText("요소 설명", "", 330).read(raw.description ?? "");
  ensure(
    typeof raw.subject === "string" && Object.hasOwn(subjects, raw.subject),
    tr('영역을 math, science, social 중에서 지정하세요.'),
  );
  const subject = raw.subject as Subject;
  const root = raw.root;
  identifier(root, "루트");
  const initial = raw.state ?? {};
  ensure(object(initial) && object(raw.elements), tr('입력값 state와 구성 요소 elements를 객체로 넣어 주세요.'));
  const supplied = initial;
  const elements: Record<string, Node> = {};
  ensure(Object.keys(raw.elements).length <= 128, tr('한 그룹에 하위 요소를 128개까지 넣을 수 있습니다.'));
  for (const [id, n] of Object.entries(raw.elements)) {
    identifier(id, "요소 이름");
    elements[id] = element(n, id);
  }
  const top = elements[root];
  ensure(top?.type === "Figure" && top.children?.length, tr('루트에는 Figure와 한 개 이상의 자식이 필요합니다.'));
  ensure(
    top.repeat === undefined && top.visible === undefined && top.caption === undefined,
    tr('Figure에는 자식과 배치 설정만 넣으세요.'),
  );
  keys(top.props ?? {}, ["columns"], "Figure");
  const state: Call["args"] = {},
    fields: Fields = {},
    controls: Record<string, string> = {};
  const visited = new Set([root]),
    active = new Set([root]);
  let panelCount = 0;
  function check(id: string, panel: boolean, depth: number) {
    identifier(id, "자식 이름");
    ensure(!active.has(id), tr('순환 연결을 끊어 주세요. {0}', id));
    ensure(!visited.has(id), tr('한 요소를 두 번 연결할 수 없습니다. 반복은 repeat을 쓰세요. {0}', id));
    ensure(depth <= 6, tr('요소 그룹은 여섯 단계까지 만들 수 있습니다.'));
    const node = elements[id];
    ensure(node, tr('elements에 {0} 요소를 추가하세요.', id));
    visited.add(id);
    active.add(id);
    const t = node.type;
    if (panel && isControl(t)) {
      ensure(
        !node.children?.length && node.repeat === undefined && node.caption === undefined,
        tr('입력에 자식·반복·기호를 넣을 수 없습니다.'),
      );
      const {key, field} = readControl(id, t, node.props ?? {}, supplied);
      ensure(!Object.hasOwn(fields, key), tr('{0} 입력은 한 번만 선언하고 여러 요소에서 읽으세요.', key));
      // Some compatible models include a redundant props.default. Keep one
      // source of truth so saving new control values cannot resurrect it.
      if (node.props && ("default" in node.props || ("value" in node.props && !object(node.props.value)))) {
        const {default: _, value, ...props} = node.props;
        elements[id] = {...node, props: {...props, value: {$bindState: "/" + key}}};
      }
      fields[key] = field;
      state[key] = field.sample;
      controls[key] = id;
      ensure(Object.keys(fields).length <= 30, tr('입력은 최대 30개까지 만들 수 있습니다.'));
    } else {
      if (panel) panelCount++;
      if (panel)
        ensure(
          t === "Stage" || t === "Preset" || authorTool(t),
          tr('등록되지 않은 그림 종류입니다. {0} · 맞춤 배치는 Stage 안에 넣으세요.', t),
        );
      else ensure(layers.includes(t), tr('등록되지 않은 도형입니다. {0}', t));
      if (t === "Stage" || t === "Group") {
        ensure(node.children?.length, tr('{0}에 한 개 이상의 도형을 연결하세요.', id));
        for (const child of node.children) check(child, false, depth + 1);
      } else ensure(!node.children?.length, tr('{0}에는 자식을 넣을 수 없습니다.', id));
    }
    active.delete(id);
  }
  for (const id of top.children) check(id, true, 1);
  const orphan = Object.keys(elements).find((k) => !visited.has(k));
  ensure(!orphan, tr('연결되지 않은 요소입니다. {0}', orphan));
  ensure(panelCount > 0, tr('그릴 그림이나 Stage를 하나 이상 연결하세요.'));
  for (const k of Object.keys(supplied))
    ensure(Object.hasOwn(fields, k), tr('{0}에 연결된 입력이 없습니다. 상수는 computed에 넣으세요.', k));
  const computed = raw.computed ?? {};
  ensure(
    object(computed) && Object.keys(computed).length <= 40,
    tr('계산값은 이름과 식으로 최대 40개까지 넣을 수 있습니다.'),
  );
  for (const k of Object.keys(computed)) {
    identifier(k, "계산 이름");
    ensure(!["i", "item", "pi", "PI", "π"].includes(k) && !Object.hasOwn(fields, k), tr('이미 쓰고 있는 이름입니다. {0}', k));
  }
  const spec: ToolSpec = {
    version: 1,
    title,
    subject,
    ...(description && {description}),
    root,
    state,
    ...(Object.keys(computed).length && {computed}),
    elements,
  };
  return {spec, fields, controls};
}
