import { t as tr } from "../i18n/index.js";
import type {Frame} from "./types.js";

export const maxSourceLength = 60_000;
export const directions = [
  "top",
  "top-right",
  "right",
  "bottom-right",
  "bottom",
  "bottom-left",
  "left",
  "top-left",
] as const;
export const quote = (v: string) => '"' + v.replaceAll('"', '\\"').replace(/\r?\n/g, " ") + '"';
export const unquote = (v?: string) => v?.replace(/^"|"$/gu, "").replaceAll('\\"', '"') ?? "";
export const tidy = (v: number) => {
  const n = Number(v.toFixed(6));
  return Object.is(n, -0) ? 0 : n;
};
export const pointLabel = (id: string) => "$\\mathrm{" + id + "}$";
export const pointKinds = new Set([
  "FreePoint",
  "MidPoint",
  "PointOnPath",
  "Projection",
  "Intersect",
  "ArcEnd",
  "ClosestPointOnPath",
  "DirectionalOffset",
  "VectorOffset",
  "PathTangentOffset",
  "ReflectPoint",
  "Division",
  "Centroid",
  "Orthocenter",
  "RotatePoint",
  "TranslatePoint",
  "DilatePoint",
  "AsymptotePoint",
  "ConicTangent",
  "Point3D",
  "Tangent",
  "ParallelTangent",
  "TangentLine",
  "QuadTangent",
  "QuadParallelTangent",
  "QuadFDTangent",
  "QuadFDParallelTangent",
  "PolyTangent",
  "PolyParallelTangent",
  "FuncTangent",
  "FuncParallelTangent",
]);
export const pathKinds = new Set([
  "Segment",
  "Line",
  "Ray",
  "Vector",
  "AngleBisector",
  "ParallelLine",
  "PerpendicularLine",
  "Polygon",
  "Circle",
  "Circumcircle",
  "Incircle",
  "Arc",
  "Ellipse",
  "Hyperbola",
  "Conic5",
  "ReflectCurve",
  "RotateCurve",
  "TranslateCurve",
  "DilateCurve",
  "Function",
  "FunctionGraph",
  "ParametricCurve",
  "Parametric",
  "Quadratic",
  "QuadraticFD",
  "Polynomial",
]);

export type Args = Record<string, string>;
export type Declaration = {
  id: string;
  kind: string;
  index: number;
  section: "objects" | "annotations" | "constraints";
  positional: string[];
  fields: Args;
  bracket: boolean;
  comment: string;
};

/** Keep the source as the document. This scanner only locates spans for the
 * editor. ClassGeo handles expressions, constraints and geometric evaluation. */
function fragments(text: string, delim: string) {
  const parts: string[] = [];
  let first = 0,
    depth = 0,
    string = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (string && c === "\\") {
      i++;
      continue;
    }
    if (c === '"') {
      string = !string;
      continue;
    }
    if (string) continue;
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    if (c === delim && depth === 0) {
      parts.push(text.slice(first, i).trim());
      first = i + 1;
      if (delim === "#") break;
    }
  }
  parts.push(text.slice(first).trim());
  return parts;
}
export function splitArguments(text: string) {
  const positional: string[] = [];
  const fields: Args = Object.create(null);
  for (const part of fragments(text, ",")) {
    const q = part.match(/^([a-zA-Z_]\w*)\s*=\s*([\s\S]*)$/);
    if (q) fields[q[1]] = q[2].trim();
    else if (part) positional.push(part);
  }
  return {positional, fields};
}
export function declaration(
  line: string,
  index = 0,
  section: Declaration["section"] = "objects",
): Declaration | undefined {
  const [body, comment] = fragments(line, "#");
  const q = body.match(/^([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)\s*([[(])(.*)[\])]$/);
  if (!q) return;
  return {
    id: q[1],
    kind: q[2],
    index,
    section,
    bracket: q[3] === "[",
    comment: comment ? " # " + comment : "",
    ...splitArguments(q[4]),
  };
}
export function readSource(dsl: string) {
  const lines = dsl.replace(/^\uFEFF/, "").split(/\r?\n/);
  const rows: Declaration[] = [];
  const meta = new Map<string, {index: number; value: string}>();
  const byId = new Map<string, Declaration>();
  const notes = new Map<string, Declaration>();
  let section: Declaration["section"] = "objects";
  for (const [index, line] of lines.entries()) {
    const t = line.trim();
    if (!t || t[0] === "#") continue;
    if (t === "---constraints---") {
      section = "constraints";
      continue;
    }
    if (t === "---annotations---") {
      section = "annotations";
      continue;
    }
    if (t.startsWith("@")) {
      const match = fragments(t, "#")[0].match(/^@(\w+)\s*:\s*(.*)$/);
      if (match) meta.set(match[1], {index, value: match[2]});
      continue;
    }
    const row = declaration(line, index, section);
    if (!row) continue;
    rows.push(row);
    byId.set(row.id, row);
    if (row.kind === "Annotation") notes.set(row.positional[0], row);
  }
  const raw = meta.get("frame")?.value;
  let frame: Frame | undefined;
  if (raw) {
    const {x, y, width, height} = splitArguments(raw).fields;
    if ([x, y, width, height].every((v) => Number.isFinite(Number(v))) && Number(width) > 0 && Number(height) > 0)
      frame = {x: Number(x), y: Number(y), width: Number(width), height: Number(height)};
  }
  const fallback = dsl.match(/^\s*#\s*@widthMm:\s*([\d.]+)/m)?.[1];
  const mm = Number(meta.get("printWidthMm")?.value ?? fallback ?? 60);
  return {lines, meta, rows, byId, notes, frame, mm};
}
export type Source = ReturnType<typeof readSource>;
export function isFree(q: Declaration) {
  return q.kind === "FreePoint" && q.positional.length === 2 && q.positional.every((v) => Number.isFinite(Number(v)));
}
export function checkWidth(mm: number) {
  if (!Number.isFinite(mm) || mm < 10 || mm > 300) throw Error(tr('인쇄 폭은 10~300mm 사이의 숫자로 입력하세요.'));
  return mm;
}
export function setDirective(dsl: string, key: string, value?: string | number) {
  const s = readSource(dsl);
  const at = s.meta.get(key)?.index;
  const next = "@" + key + ": " + value;
  if (at !== undefined) {
    if (value === undefined) s.lines.splice(at, 1);
    else s.lines[at] = next;
  } else if (value !== undefined) s.lines.splice((s.meta.get("version")?.index ?? -1) + 1, 0, next);
  return s.lines.join("\n");
}

export type Fields = Record<string, string | number | boolean | undefined>;
export function formatFields(fields: Fields, args: string[] = []) {
  return [
    ...args,
    ...Object.entries(fields)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => k + "=" + v),
  ].join(", ");
}
export function formatRow(q: Declaration, fields: Fields = {}, args = q.positional) {
  return (
    q.id +
    ": " +
    q.kind +
    (q.bracket ? "[" : "(") +
    formatFields({...q.fields, ...fields}, args) +
    (q.bracket ? "]" : ")") +
    q.comment
  );
}
export function freeId(source: Source, base: string) {
  if (!source.byId.has(base)) return base;
  let i = 2;
  while (source.byId.has(base + i)) i++;
  return base + i;
}

export function appendDeclarations(dsl: string, objects: string[], notes: string[] = []) {
  const lines = dsl.trimEnd().split(/\r?\n/);
  const at = lines.findIndex((t) => /^---(annotations|constraints)---/.test(t.trim()));
  lines.splice(at < 0 ? lines.length : at, 0, ...objects);
  if (notes.length) {
    if (!lines.some((t) => t.trim() === "---annotations---")) lines.push("---annotations---");
    lines.push(...notes);
  }
  return lines.join("\n");
}
export function setFields(dsl: string, id: string, fields: Fields, positionals?: string[]) {
  const source = readSource(dsl),
    q = source.byId.get(id);
  if (!q) throw Error(tr('객체 {0}를 찾을 수 없습니다.', id));
  source.lines[q.index] = formatRow(q, fields, positionals);
  return source.lines.join("\n");
}
export function setAnnotation(dsl: string, id: string, fields: Fields) {
  const source = readSource(dsl),
    q = source.notes.get(id);
  if (q) return setFields(dsl, q.id, fields);
  return appendDeclarations(
    dsl,
    [],
    [freeId(source, "ann_" + id) + ": Annotation(" + formatFields({visible: true, ...fields}, [id]) + ")"],
  );
}

// A moved caption becomes a Text row. If its conventional ID was taken,
// the editor records the allocated ID without changing ClassGeo syntax.
export function axisText(s: Source, key: string) {
  const prefix = "# kice axis " + key + ": ";
  const id = s.lines.find((line) => line.startsWith(prefix))?.slice(prefix.length).trim() ?? "axis_" + key;
  const row = s.byId.get(id);
  return row?.kind === "Text" ? row : undefined;
}

export function axisLetter(key: string, name: string) {
  if (!/^[A-Za-z]$/.test(name)) return name;
  return key === "originLabel" ? pointLabel(name) : "$" + name + "$";
}

export function placedAxisLabel(s: Source, row: Declaration, name: string) {
  const axes = s.meta.get("axes");
  if (!axes || !/^[A-Za-z]$/.test(name)) return name;
  const {fields} = splitArguments(axes.value);
  for (const key of ["xLabel", "yLabel", "originLabel"])
    if (fields[key] === '""' && axisText(s, key) === row) return axisLetter(key, name);
  return name;
}

/** The runtime accepts the print width as an option. Blank its directive in
 * place to preserve diagnostic line numbers. */
export function engineInput(source: Source, engine: "upmath" | "mathjax") {
  const lines = source.lines.map((line) => {
    if (/^\s*@(?:printWidthMm|mathRenderer)\s*:/.test(line)) return "";
    // Solver directives use a separate tokenizer. Keep inline notes in
    // the editable source without treating them as part of the expression.
    if (/^\s*@(let|solve)\s*:/.test(line) && line.includes("#")) return fragments(line, "#")[0];
    return line;
  });
  for (const q of source.rows) {
    const f = q.fields;
    // Older files can contain a moved axis caption retyped as plain text.
    // Restore its math style for rendering without rewriting the source.
    if (q.kind === "Text" && f.isLatex !== "true") {
      const raw = unquote(f.text);
      const text = placedAxisLabel(source, q, raw);
      if (text !== raw) lines[q.index] = formatRow(q, {text: quote(text), isLatex: true});
      continue;
    }
    // The print preset makes hatched strokes opaque, even with a fillOpacity.
    // Composite the ink onto paper before print conversion. Preserve the source,
    // line numbers, and any expressions controlled by the solver.
    if (q.kind !== "FillRegion" || unquote(f.pattern) !== "hatch") continue;
    const opacity = +f.fillOpacity,
      color = +(f.fillColor ?? 2328304);
    if (!(opacity >= 0 && opacity < 1 && Number.isInteger(color))) continue;
    const tone = ((color >> 16) & 255) * 0.2126 + ((color >> 8) & 255) * 0.7152 + (color & 255) * 0.0722;
    const gray = Math.round(255 - opacity * (255 - tone));
    lines[q.index] = formatRow(q, {fillColor: gray * 0x010101, fillOpacity: 1});
  }
  if (!lines.some((t) => t.trim() && !t.trim().startsWith("#"))) throw Error(tr('도면에 점이나 경로를 추가하세요.'));
  const where = source.meta.get("mathRenderer")?.index ?? source.meta.get("printWidthMm")?.index;
  const directive = '@mathRenderer: "' + engine + '"';
  if (where === undefined) lines.unshift(directive);
  else lines[where] = directive;
  return {dsl: lines.join("\n"), extra: where === undefined ? 1 : 0};
}
