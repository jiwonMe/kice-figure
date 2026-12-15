import {controlFromField} from "../authoring/custom/controls.js";
import type {Node, ToolSpec} from "../authoring/custom/spec.js";
import type {Fields} from "../authoring/fields.js";

export function bind(type: string, title: string, description: string, fields: Fields, state: ToolSpec["state"]): ToolSpec {
  const props: Record<string, unknown> = {};
  const elements: Record<string, Node> = {root: {type: "Figure", children: [...Object.keys(fields), "assembly"]}};
  for (const [k, field] of Object.entries(fields)) {
    const {element} = controlFromField(k, field);
    elements[k] = {...element, ...(k.startsWith("ref_") && {visible: {$state: "/compare"}})};
    props[k] = {$state: "/" + k};
  }
  elements.assembly = {type, props};
  return {version: 1, title, subject: "science", description, state, root: "root", elements};
}
