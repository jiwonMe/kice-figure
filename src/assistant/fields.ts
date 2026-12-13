import schema from "kice-figure/schema/figure-v1.schema.json" with {type: "json"};
import type {RecordNode} from "../workspace/figure-path.js";

export const definitions: Record<string, RecordNode> = schema.definitions;
export function resolve(rule: RecordNode): RecordNode {
  const ref = rule?.$ref;
  return ref && ref.startsWith("#/definitions/") ? (definitions[ref.slice(14)] ?? rule) : rule;
}
const record = (v: unknown): v is RecordNode => !!v && typeof v === "object" && !Array.isArray(v);

/** Only run after a strict schema failure, on the isolated working copy.
 * Recover equivalent scalar notations when their target schema is unique.
 * Do not discard unknown fields or fill in scientific data. */
export function normalizeNative(marks: unknown[]) {
  let fixed = 0;
  function node(raw: unknown, field: RecordNode, depth: number): unknown {
    if (depth > 40 || !field || raw == null) return raw;
    const shape = resolve(field);
    if (!shape) return raw;
    const alternatives: RecordNode[] | undefined = shape.anyOf ?? shape.oneOf;
    if (alternatives) {
      // Some positions are a fraction or a keyword such as "peak". Never
      // coerce a string if a free-form id/string is another valid option.
      const number = alternatives.filter((r) => r.type === "number" || r.type === "integer");
      if (
        typeof raw === "string" &&
        number.length === 1 &&
        alternatives.every((r) => r === number[0] || (Object.hasOwn(r, "const") && r.const !== raw))
      )
        return node(raw, number[0], depth + 1);
      return raw;
    }
    if (typeof raw === "string") {
      if (
        shape.type === "object" &&
        shape.required?.length === 1 &&
        shape.required[0] === "text" &&
        shape.properties?.text?.type === "string"
      ) {
        fixed++;
        return {text: raw};
      }
      if (
        (shape.type === "number" || shape.type === "integer") &&
        /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?$/.test(raw) &&
        Math.abs(Number(raw)) <= 1e12
      ) {
        fixed++;
        return Number(raw);
      }
      if (shape.type === "boolean" && (raw === "true" || raw === "false")) {
        fixed++;
        return raw === "true";
      }
    }
    if (Array.isArray(raw) && shape.items && !Array.isArray(shape.items)) {
      for (let i = 0; i < raw.length; i++) raw[i] = node(raw[i], shape.items, depth + 1);
    }
    if (record(raw) && shape.properties) {
      for (const key of Object.keys(raw)) {
        if (!Object.hasOwn(shape.properties, key)) continue;
        raw[key] = node(raw[key], shape.properties[key], depth + 1);
      }
    }
    return raw;
  }
  function visit(marks: unknown[], depth = 0) {
    if (depth > 40) return;
    for (const m of marks) {
      if (!record(m)) continue;
      if (m.type === "group" && Array.isArray(m.marks)) visit(m.marks, depth + 1);
      if (typeof m.type !== "string" || !Object.hasOwn(definitions, m.type)) continue;
      const type = definitions[m.type];
      if (type.properties?.type?.const === m.type) node(m, type, 0);
    }
  }
  visit(marks);
  return fixed;
}
