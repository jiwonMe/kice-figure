import { t } from "../../i18n/index.js";
import {parentsOf} from "../edit.js";
import {formatRow, readSource, type Declaration, type Source} from "../source.js";

export type Constant = {
  curve: string;
  sections?: string[];
  expr: string;
  arg: number;
  start: number;
  text: string;
  variable: string;
};

// Visible and hidden pieces of a closed cross-section often use the
// same equation on adjacent intervals. A shared fill is evidence that
// the seam is intentional. Never link unrelated copies by value alone.
function joinedSections(s: Source, row: Declaration): string[] {
  const axis = ["ParametricCurve", "Parametric"].includes(row.kind) ? "t" : "x";
  const start = axis + "Min",
    end = axis + "Max";
  const touching = (a?: string, b?: string) => !!a && !!b && (a === b || (Number.isFinite(+a) && +a === +b));
  const joined = new Set([row.id]);
  const faces = s.rows.filter((q) => q.kind === "FillRegion").map((q) => parentsOf(s, q));
  for (const id of joined) {
    const piece = s.byId.get(id)!;
    for (const members of faces) {
      if (!members.includes(id)) continue;
      for (const key of members) {
        if (joined.has(key)) continue;
        const q = s.byId.get(key)!;
        if (
          q.kind !== row.kind ||
          q.positional.length !== row.positional.length ||
          !q.positional.every((value, i) => value === row.positional[i])
        )
          continue;
        if (touching(piece.fields[end], q.fields[start]) || touching(piece.fields[start], q.fields[end]))
          joined.add(key);
      }
    }
  }
  joined.delete(row.id);
  return [...joined];
}

// A gesture may bind a sole effective coefficient. Several candidates
// require an explicit choice in the menu. Domain bounds, powers,
// subscripts in identifiers, existing substitutions and solver equations
// are not coefficients. A repeated number denotes separate occurrences.
export function functionConstants(s: Source, id: string): Constant[] {
  const result: Constant[] = [];
  const reserved = new Set(s.lines.join("\n").match(/[A-Za-z_]\w*/g));
  const visited = new Set([id]);
  const shared = new Set<string>();
  for (const key of visited) {
    const q = s.byId.get(key);
    if (!q || q.section !== "objects") continue;
    for (const parent of parentsOf(s, q)) visited.add(parent);
    if (!["Function", "FunctionGraph", "ParametricCurve", "Parametric"].includes(q.kind)) continue;
    if (shared.has(key)) continue;
    const sections = joinedSections(s, q);
    for (const other of sections) shared.add(other);
    for (const [arg, raw] of q.positional.entries()) {
      if (!/^"[^"\\]*"$/.test(raw)) continue;
      const expr = raw.slice(1, -1);
      for (const m of expr.matchAll(/\$\{[^{}]*\}|[A-Za-z_]\w*|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/g)) {
        const text = m[0],
          start = m.index;
        if (!Number.isFinite(+text) || /\^\s*[+-]?\s*$/.test(expr.slice(0, start))) continue;
        let variable = "coef_" + key,
          count = 1;
        while (reserved.has(variable)) variable = "coef_" + key + ++count;
        reserved.add(variable);
        result.push({curve: key, arg, expr, start, text, variable, ...(sections.length && {sections})});
        if (result.length === 10) return result;
      }
    }
  }
  return result;
}

export function connectConstant(dsl: string, item: Constant): string {
  const source = readSource(dsl);
  const {curve, arg, expr, start, text, variable} = item;
  const row = source.byId.get(curve);
  if (!row || row.positional[arg] !== '"' + expr + '"' || expr.slice(start, start + text.length) !== text)
    throw Error(t('함수식이 바뀌었습니다. 점을 다시 선택하세요.'));
  const args = row.positional.slice();
  args[arg] = '"' + expr.slice(0, start) + "(${" + variable + "})" + expr.slice(start + text.length) + '"';
  const sections = joinedSections(source, row);
  if ((item.sections ?? []).join(",") !== sections.join(","))
    throw Error(t('면의 경계가 바뀌었습니다. 점을 다시 선택하세요.'));
  for (const id of [curve, ...sections]) {
    const piece = source.byId.get(id)!;
    source.lines[piece.index] = formatRow(piece, {}, args);
  }
  const first = source.rows[0].index;
  // Distinguish multiple terms from one curve in the drive menu and
  // inspector, including when their current values happen to be equal.
  const index = variable.slice(("coef_" + curve).length);
  const suffix = "의 상수" + (index ? " " + index : "");
  const name = curve.slice(0, 16 - suffix.length) + suffix;
  source.lines.splice(first, 0, "# " + variable + ": " + name, "@let: " + variable + " = " + text);
  return source.lines.join("\n");
}
