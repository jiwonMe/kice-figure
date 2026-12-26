import { t as tr } from "../../i18n/index.js";
import type {FigureMark} from "../../types.js";
import type {PresetFactory} from "../../assistant/patch.js";
import {assertFigureSchema} from "../../validate.js";
import {authorTool} from "../catalog.js";
import {layoutPanels, maxPanels, place, type PlacedPanel} from "../compose.js";
import {ensure, integer, keys, numberField, object, readFields, shortText} from "../fields.js";
import {exampleCall, type Tool, type Call, type Panel} from "../model.js";
import {type Scope} from "./calculation.js";
import {bind, directState, logic, repeatScopes} from "./binding.js";
import {isControl} from "./controls.js";
import {presetLayer, renderLayer} from "./layers.js";
import {inspectJson, readSpec, type Node, type Form, type ToolSpec} from "./spec.js";

export type CustomTool = Tool & {
  spec: ToolSpec;
  controls: Record<string, string>;
  visible: (values: Call["args"]) => Set<string>;
};
type Job = {call: Call; paint: (group: Call[]) => Panel};

function at<T>(label: string, render: () => T) {
  try {
    return render();
  } catch (e) {
    throw Error(label + " · " + (e instanceof Error ? e.message : tr('요소 설정을 확인하세요.')));
  }
}
function visible(n: Node, s: Scope) {
  return n.visible === undefined || logic(bind(n.visible, s));
}
function materialize(n: Node, s: Scope) {
  const result = bind(n.props ?? {}, s);
  ensure(object(result), tr('props에는 속성 이름과 값을 넣으세요.'));
  inspectJson(result);
  return result;
}
function rootScope(spec: ToolSpec, values: Call["args"]) {
  const scope: Scope = {state: {...values}, budget: {remaining: 24000}};
  for (const [key, expr] of Object.entries(spec.computed ?? {})) {
    const value = at(key, () => bind(expr, scope));
    inspectJson(value);
    scope.state[key] = value;
  }
  return scope;
}
function sliderBounds(node: Node, fields: Form["fields"]) {
  const bounds: Record<string, {min: number; max: number}> = {};
  for (const [k, binding] of Object.entries(node.props ?? {})) {
    const ref = directState(binding);
    if (!ref) continue;
    const field = fields[ref];
    if (field?.slider && field.min !== undefined && field.max !== undefined)
      bounds[k] = {min: field.min, max: field.max};
  }
  return bounds;
}
function instantiate({spec, fields}: Form, args: Call["args"], create?: PresetFactory): Panel {
  const scope = rootScope(spec, args);
  const root = spec.elements[spec.root];
  const columns = integer("열 개수", 1, 1, 3).read(bind(root.props?.columns ?? 1, scope));
  const jobs: Job[] = [];
  let steps = 0,
    presets = 0,
    cost = 0;
  function each(id: string, s: Scope, run: (n: Node, p: Record<string, unknown>, scope: Scope) => void) {
    const node = spec.elements[id];
    if (isControl(node.type)) return;
    at(id, () => {
      for (const context of repeatScopes(node.repeat, s)) {
        ensure(++steps <= 320, tr('반복을 펼친 요소 수는 320개까지입니다.'));
        if (!visible(node, context)) continue;
        const props = materialize(node, context);
        cost += JSON.stringify(props).length;
        ensure(cost <= 200000, tr('요소의 입력 자료가 너무 많습니다. 반복 범위를 줄여 주세요.'));
        run(node, props, context);
      }
    });
  }
  function stage(top: Node, p: Record<string, unknown>, s: Scope) {
    const {width, height, ...rest} = p;
    const page = {
      width: integer("그림 너비", 540, 30, 3000).read(width ?? 540),
      height: integer("그림 높이", 280, 30, 3000).read(height ?? 280),
    };
    const marks: FigureMark[] = [];
    const warnings: string[] = [];
    const item = (type: string, props: Record<string, unknown>, id: string, dx = 0, dy = 0) => {
      ensure(marks.length < 200, tr('한 그림의 요소 수는 200개까지입니다.'));
      if (type === "Preset") ensure(++presets <= 16, tr('전용 요소는 16개까지 넣을 수 있습니다.'));
      const mark = type === "Preset" ? presetLayer(props, page, create) : renderLayer(type, props, id);
      const placed = place(mark, dx, dy);
      const u = placed as Record<string, any>;
      const x = u.x ?? u.encode?.update?.x?.value,
        y = u.y ?? u.encode?.update?.y?.value;
      if (x < 0 || y < 0 || x > page.width || y > page.height) warnings.push(id + "의 기준점이 그림 밖에 있습니다.");
      marks.push(placed);
    };
    function children(node: Node, ctx: Scope, x: number, y: number) {
      for (const child of node.children ?? [])
        each(child, ctx, (n, q, sub) => {
          if (n.type === "Group") {
            keys(q, ["x", "y"], "그룹");
            const offset = numberField("그룹 위치", 0, -5000, 5000);
            children(n, sub, x + offset.read(q.x ?? 0), y + offset.read(q.y ?? 0));
          } else item(n.type, q, child, x, y);
        });
    }
    if (top.type === "Preset") item("Preset", rest, "preset");
    else {
      keys(rest, [], "Stage");
      children(top, s, 0, 0);
    }
    ensure(marks.length, tr('표시되는 요소가 없습니다. 반복 수와 표시 조건을 확인하세요.'));
    assertFigureSchema({figureVersion: 1, page, marks});
    return {...page, marks, warnings, checks: ["편집 가능한 요소 " + marks.length + "개"]};
  }
  for (const id of root.children!)
    each(id, scope, (node, p, ctx) => {
      ensure(jobs.length < maxPanels, tr('한 요소에서 최대 {0}개의 그림을 만들 수 있습니다.', maxPanels));
      const caption = shortText("그림 기호", "", 18).read(bind(node.caption ?? "", ctx));
      if (node.type === "Stage" || node.type === "Preset") {
        const panel = stage(node, p, ctx);
        jobs.push({call: {tool: node.type, args: {}, caption}, paint: () => panel});
      } else {
        const t = authorTool(node.type)!;
        const {args, paint} = t.prepare(p, sliderBounds(node, fields));
        jobs.push({call: {tool: t.id, args, caption}, paint: (others) => at(id, () => paint(others))});
      }
    });
  ensure(jobs.length, tr('그림이 모두 꺼져 있습니다. 표시 조건을 확인하세요.'));
  const group = jobs.map((q) => q.call);
  const panels: PlacedPanel[] = jobs.map(({call, paint}) => {
    const q = paint(group);
    return {...q, call, width: Math.max(q.width, (call.caption?.length ?? 0) * 19)};
  });
  return layoutPanels(panels, Math.min(columns, panels.length));
}

export function buildTool(form: Form, id: string, create?: PresetFactory): CustomTool {
  const {spec, fields, controls} = form;
  ensure(id.startsWith("user:") && !authorTool(id), tr('요소 이름이 중복되었습니다.'));
  return {
    id,
    title: spec.title,
    spec,
    controls,
    fields,
    topic: "내 요소",
    subject: spec.subject,
    description: spec.description ?? "",
    example: spec.description ?? spec.title,
    match: /$^/,
    visible(values) {
      try {
        const scope = rootScope(spec, readFields(fields, values));
        return new Set(Object.keys(fields).filter((k) => visible(spec.elements[controls[k]], scope)));
      } catch {
        return new Set(Object.keys(fields));
      }
    },
    prepare(input) {
      const args = readFields(fields, input);
      return {args, paint: () => instantiate(form, args, create)};
    },
  };
}
export function customTool(raw: unknown, id = "user:draft", create?: PresetFactory) {
  return buildTool(readSpec(raw), id, create);
}
export function proofTool(tool: CustomTool) {
  const {args} = exampleCall(tool);
  const panel = tool.prepare(args).paint([]);
  ensure(panel.width <= 4095 && panel.height <= 4095, tr('그림 크기를 줄여 주세요.'));
  return assertFigureSchema({
    figureVersion: 1,
    page: {width: panel.width + 2, height: panel.height + 2},
    typography: "kice-print",
    marks: panel.marks.map((m) => place(m, 1, 1)),
  });
}
