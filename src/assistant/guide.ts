import {definitions, resolve} from "./fields.js";
import type {FigureSpec} from "../types.js";
import {assertFigureSchema} from "../validate.js";
import {child, markPath, type RecordNode} from "../figure-path.js";
import {layerLocks, containsLayer, hiddenLayer} from "../layer-selection.js";
import {applyResult, isEmpty, type EditScope, type PresetFactory} from "./patch.js";

function hint(raw: RecordNode): string {
  const d = resolve(raw);
  if (!d) return "";
  const choices: RecordNode[] | undefined = d.anyOf ?? d.oneOf;
  if (choices && choices.length <= 8) {
    const options = choices.map((v) => (v.type || v.const !== undefined || v.enum ? hint(v) : "")).filter(Boolean);
    if (options.length === choices.length) return [...new Set(options)].join("|");
  }
  if (d.enum?.length) return d.enum.length <= 12 ? d.enum.join("|") : "enum";
  if (d.const !== undefined) return String(d.const);
  if (d.type === "array") return (d.items?.type === "number" ? "number" : "") + "[]";
  if (d.type === "object") return "{}";
  if (d.type === "number" || d.type === "integer")
    return d.minimum === 0 && d.maximum === 1
      ? "0…1"
      : d.exclusiveMinimum === 0
        ? ">0"
        : d.minimum === 0
          ? "≥0"
          : "number";
  return d.type ?? "";
}
/** Project the actual editor schema for one native mark. Required keys and
 * nested item contracts come first. Avoid shipping the large Vega union. */
export function signature(type: string, budget = 1650) {
  const d = Object.hasOwn(definitions, type) ? definitions[type] : undefined;
  if (!d?.properties) return "";
  const queue = [{key: type, d, depth: 0}];
  const lines: string[] = [];
  let size = 0;
  const seen = new Set<RecordNode>();
  for (let i = 0; i < queue.length && i < 32; i++) {
    const {key, d, depth} = queue[i];
    if (!d?.properties || seen.has(d)) continue;
    seen.add(d);
    const required = new Set<string>(Array.isArray(d.required) ? d.required : []);
    const fields: string[] = [];
    const keys = Object.keys(d.properties).sort((a, b) => Number(required.has(b)) - Number(required.has(a)));
    for (const prop of keys) {
      if (["locked", "usermeta", "marks", "transform", "signals", "on"].includes(prop)) continue;
      const raw = resolve(d.properties[prop]);
      const desc = hint(raw);
      fields.push((required.has(prop) ? "*" : "") + prop + (desc ? ":" + desc : ""));
      if (depth < 2) {
        const sub = raw.items && !Array.isArray(raw.items) ? resolve(raw.items) : raw;
        if (sub?.properties) queue.push({key: key + "." + prop + (raw.items ? "[]" : ""), d: sub, depth: depth + 1});
      }
    }
    const line = key + " { " + fields.join(", ") + " }";
    if (size + line.length <= budget) {
      size += line.length + 1;
      lines.push(line);
    }
  }
  return lines.join("\n");
}
type GuideOptions = {
  doc: FigureSpec;
  scope: EditScope;
  presets: string[];
  create: PresetFactory;
  task: string;
  focus?: string;
  review?: boolean;
};
const safe = (v: string) => !/(?:data:|https?:|<svg)/i.test(v);
const show = (v: unknown) =>
  JSON.stringify(v, (k, a) =>
    ["$schema", "url", "href", "usermeta", "signals", "transform", "on", "signal"].includes(k)
      ? undefined
      : typeof a === "string" && !safe(a)
        ? "[omitted]"
        : a,
  );
/** Print actual index paths, never invented object fields. Editing a locked
 * or unselected sibling must not reveal extra JSON as a side effect. */
function currentPaths({doc, scope, task, focus}: GuideOptions) {
  const fixed = new Set([...layerLocks(doc), ...(scope.hidden ?? [])]);
  const focused = [...(focus ?? "").matchAll(/"path"\s*:\s*"(\/marks\/\d+(?:\/[\w.-]+)*)"/g)].map((m) => m[1] + "/");
  const priority = (path: string) =>
    focused.reduce((rank, prefix) => (path.startsWith(prefix) ? Math.max(rank, prefix.split("/").length) : rank), 0);
  const paths: {path: string; value: string | boolean | number; weight: number}[] = [];
  const types = new Set<string>();
  let walked = 0;
  function visit(node: unknown, path: string, depth: number) {
    if (++walked > 10000 || depth > 12) return;
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        if (
          [
            "id",
            "type",
            "name",
            "url",
            "href",
            "marks",
            "signals",
            "signal",
            "events",
            "expr",
            "on",
            "transform",
            "usermeta",
            "locked",
            "$schema",
          ].includes(k) ||
          !/^[\w.-]+$/.test(k)
        )
          continue;
        visit(v, path + "/" + k, depth + 1);
      }
      return;
    }
    if (typeof node !== "number" && typeof node !== "string" && typeof node !== "boolean") return;
    if (typeof node === "string" && (!safe(node) || node.length > 65)) return;
    const label = /(?:text|label|title|numerator|denominator)(?:\/value)?$/.test(path);
    const component = priority(path);
    const weight =
      (label ? 8 : 0) +
      component * 4 +
      (label && typeof node === "string" && node && task.includes(node) ? 16 : 0) +
      (/\/(?:x|y|width|height|at|fontSize)(?:\/value)?$/.test(path) ? 4 : 0) -
      depth * 0.35;
    paths.push({path, value: node, weight});
  }
  function layers(marks: unknown[], prefix = "") {
    for (const [i, m] of marks.entries()) {
      const id = child(prefix, i);
      if (hiddenLayer(id, fixed)) continue;
      const mark = m as RecordNode;
      if (mark.type === "image") continue;
      if (mark.type === "group" && Array.isArray(mark.marks)) layers(mark.marks, id);
      if (scope.selected?.length && !scope.selected.some((k) => containsLayer(k, id))) continue;
      if (mark.type) types.add(mark.type);
      visit(mark, "/" + markPath(id).join("/"), 0);
    }
  }
  layers(doc.marks ?? []);
  return {types: [...types], paths: paths.sort((a, b) => b.weight - a.weight).slice(0, 22)};
}
export function operationGuide(o: GuideOptions) {
  const {doc, scope, review} = o;
  const blank = isEmpty(doc) && !scope.selected?.length;
  const lines: string[] = [];
  const size = () => lines.join("\n").length;
  const budget = review ? 3600 : 8100;
  function add(line: string) {
    if (line && line.length + size() + 1 < budget) lines.push(line);
  }
  const contract = new Set<string>();
  if (!blank) {
    const {types, paths} = currentPaths(o);
    if (paths.length) {
      for (const p of paths.slice(0, 4)) {
        const value =
          typeof p.value === "number"
            ? p.value + 1
            : typeof p.value === "boolean"
              ? !p.value
              : p.value === "P"
                ? "Q"
                : "P";
        const patch = [{op: "replace" as const, path: p.path, value}];
        try {
          applyResult(doc, {summary: "", patch, done: false}, scope);
        } catch {
          continue;
        }
        add(
          "EXISTING FIGURE. Syntax example with a verified CURRENT path (change the value as requested): " +
            JSON.stringify({patch}),
        );
        break;
      }
      add(
        "Current editable paths and values (subset):\n" + paths.map((p) => p.path + " = " + show(p.value)).join("\n"),
      );
    }
    for (const t of types.slice(0, 2)) contract.add(t);
  }
  if (!scope.selected?.length && !review) {
    const keys = [...new Set(o.presets)];
    let count = 0;
    for (const key of keys) {
      if (count >= (blank ? 3 : 1)) break;
      try {
        const mark = o.create(key, undefined, doc.page) as RecordNode;
        if (!mark?.type) continue;
        assertFigureSchema({figureVersion: 1, page: doc.page ?? {width: 660, height: 353}, marks: [mark]});
        const operation = JSON.stringify({patch: [{op: "add", path: "/marks/-", value: {preset: key}}]});
        add(key + " → " + operation);
        const sample = show(mark);
        if (sample.length <= 1950 && size() + sample.length < budget - 1650)
          add(
            "Expanded at /marks/" +
              (doc.marks?.length ?? 0) +
              " if appended first. Inspect only; do not repeat this object: " +
              sample,
          );
        contract.add(mark.type);
        count++;
      } catch {
        /* A non-insertable template is not a suggested operation. */
      }
    }
  }
  if (!lines.length && blank)
    add("Choose the relevant preset key and insert it with the add operation at /marks/-. Use a short complete patch.");
  const rules = [...contract].map((t) => signature(t, review ? 850 : 1450)).filter(Boolean);
  if (rules.length) {
    add(
      "Schema notes, not JSON. * means required on raw objects, {} object, [] array, | allowed alternatives. Presets supply all required keys. Omit unknown properties.",
    );
    for (const line of rules) add(line);
  }
  return lines.join("\n");
}
