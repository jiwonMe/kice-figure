import { t as tr } from "../../i18n/index.js";
import {authorTool} from "../catalog.js";
import {ensure, type Field, type Value} from "../fields.js";
import {exampleCall, type Plan, type Tool} from "../model.js";
import {controlFromField} from "./controls.js";
import type {ToolSpec} from "./spec.js";

export type Handle = {
  key: string;
  panel: number;
  name: string;
  field: Field;
  value: Value;
  label: string;
  mode: "input" | "fixed" | "linked";
  link?: string;
};
export function handlesForPlan(plan: Plan) {
  const output: Handle[] = [];
  for (const [panel, c] of plan.panels.entries()) {
    const t = authorTool(c.tool);
    ensure(t, tr('선택한 요소의 속성을 직접 수정하세요.'));
    const {args} = t.prepare(c.args);
    for (const [name, field] of Object.entries(t.fields)) {
      const key = "p" + (panel + 1) + "_" + name;
      const label = (plan.panels.length > 1 ? (c.caption || "그림 " + (panel + 1)) + " · " : "") + field.label;
      output.push({
        panel,
        key,
        name,
        label,
        field,
        value: args[name],
        mode:
          !field.optional || ((!Array.isArray(args[name]) || !!args[name].length) && output.length < 9)
            ? "input"
            : "fixed",
      });
    }
  }
  // Several tools only have optional inputs. Always expose a useful starting point.
  for (const [panel] of plan.panels.entries()) {
    const a = output.filter((h) => h.panel === panel);
    if (!a.some((h) => h.mode === "input") && a[0]) a[0].mode = "input";
  }
  return output;
}
export function compatibleHandle(h: Handle, q: Handle) {
  if (h.field.kind !== q.field.kind || q.mode !== "input" || h.key === q.key) return false;
  if (h.field.kind === "choice" && JSON.stringify(h.field.options) !== JSON.stringify(q.field.options)) return false;
  try {
    h.field.read(q.value);
    return true;
  } catch {
    return false;
  }
}
export function deriveSpec(plan: Plan, handles = handlesForPlan(plan)): ToolSpec {
  const t = authorTool(plan.panels[0].tool)!;
  const children: string[] = [];
  const spec: ToolSpec = {
    version: 1,
    title: t.title + (plan.panels.length > 1 ? " 비교" : ""),
    subject: t.subject,
    root: "figure",
    state: {},
    elements: {figure: {type: "Figure", props: {columns: plan.columns}, children}},
  };
  for (const h of handles) {
    if (h.mode !== "input") continue;
    const {element, sample} = controlFromField(h.key, h.field, h.label, h.value);
    spec.elements[h.key] = element;
    spec.state[h.key] = structuredClone(sample);
    children.push(h.key);
  }
  for (const [i, c] of plan.panels.entries()) {
    const key = "panel" + (i + 1),
      props: Record<string, unknown> = {};
    for (const h of handles.filter((h) => h.panel === i)) {
      if (h.mode === "fixed") props[h.name] = h.value;
      else {
        const target = h.mode === "input" ? h : handles.find((q) => q.key === h.link && compatibleHandle(h, q));
        ensure(target, tr('{0}에 연결할 입력을 다시 선택하세요.', h.label));
        props[h.name] = {$state: "/" + target.key};
      }
    }
    spec.elements[key] = {type: c.tool, props, ...(c.caption && {caption: c.caption})};
    children.push(key);
  }
  return spec;
}
/** A single catalog element with all of its own fields in the inspector.
 * Keep the public argument names, including for model-directed value edits. */
export function editablePreset(t: Tool): ToolSpec {
  const plan = {columns: 1, panels: [exampleCall({...t, scenario: undefined})]};
  const inputs = handlesForPlan(plan).map((h) => ({...h, key: h.name, mode: "input" as const}));
  return {...deriveSpec(plan, inputs), description: t.description};
}
