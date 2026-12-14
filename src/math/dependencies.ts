import {pointKinds, unquote, type Declaration, type Source} from "./source.js";

// Visit only reference positions. A quoted function, a formula containing A,
// a named argument and a trailing comment are never dependencies on point A.
const nonRefs = new Set([
  "x",
  "y",
  "z",
  "offset",
  "ux",
  "uy",
  "n",
  "m",
  "color",
  "lineColor",
  "pointShape",
  "direction",
  "kind",
  "view",
  "index",
  "t",
  "pattern",
  "label",
  "text",
  "labelPosition",
  "isLatex",
  "visible",
  "markKind",
  "opacity",
  "pointSize",
  "lineWidth",
  "pointColor",
  "labelColor",
  "isGuide",
  "fillColor",
  "fillOpacity",
  "lineDash",
]);
export function parentsOf(s: Source, q: Declaration) {
  const refs = new Set<string>();
  function collect(text: string) {
    for (const id of text.replace(/"(?:\\.|[^"\\])*"|\$\{[^}]*\}/g, " ").match(/\b[A-Za-z_]\w*\b(?!\s*[=(])/g) ?? []) {
      if (s.byId.has(id) && id !== q.id) refs.add(id);
    }
  }
  for (const a of q.positional) collect(a);
  for (const [key, v] of Object.entries(q.fields)) {
    if (key === "boundaries") collect(unquote(v));
    else if (!nonRefs.has(key)) collect(v);
  }
  return [...refs];
}
export function linkedPoints(s: Source, ids: string[]) {
  const linked = new Set<string>();
  function visit(id: string) {
    if (linked.has(id)) return;
    linked.add(id);
    const q = s.byId.get(id);
    if (q) for (const n of parentsOf(s, q)) visit(n);
  }
  for (const id of ids) visit(id);
  return [...linked].filter((k) => pointKinds.has(s.byId.get(k)?.kind ?? ""));
}
