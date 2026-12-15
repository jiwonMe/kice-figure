import {catalog} from "../authoring/catalog.js";
import type {Field} from "../authoring/fields.js";
import type {Tool} from "../authoring/model.js";

function fieldSchema(f: Field): Record<string, unknown> {
  const description =
    f.label +
    (f.itemLength ? " (한 항목 최대 " + f.itemLength + "자)" : "") +
    (f.optional ? " (생략 시 " + JSON.stringify(f.sample) + ")" : "");
  const size = {minItems: f.min, maxItems: f.max};
  const num = {type: "number"};
  switch (f.kind) {
    case "choice":
      return {type: "string", enum: Object.keys(f.options!), description};
    case "flag":
      return {type: "boolean", description};
    case "text":
      return {type: "string", description};
    case "names":
      return {type: "array", items: {type: "string"}, ...size, description};
    case "numbers":
      return {type: "array", items: num, ...size, description};
    case "cells":
    case "rows":
      return {
        type: "array",
        items: {
          type: "array",
          items: f.kind === "cells" ? {type: "string"} : num,
          ...(f.columns ? {minItems: f.columns, maxItems: f.columns} : {minItems: 1, maxItems: f.maxColumns ?? 16}),
        },
        ...size,
        description,
      };
    default:
      return {type: f.kind, minimum: f.min, maximum: f.max, description};
  }
}
const closed = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
function schema(t: Tool) {
  return closed({
    tool: {type: "string", enum: [t.id]},
    args: closed(Object.fromEntries(Object.entries(t.fields).map(([k, f]) => [k, fieldSchema(f)]))),
    caption: {type: "string"},
  });
}

/** Pure data. The downloadable connector can validate the same requests
 * without embedding the editor's renderer, maps or native modules. */
export const creationForms = new Map(catalog.map((t) => [t.id, schema(t)]));
