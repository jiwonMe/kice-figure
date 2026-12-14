import {parentsOf} from "../edit.js";
import {formatRow, readSource, type Source} from "../source.js";

export type Constant = {
  curve: string;
  expr: string;
  arg: number;
  start: number;
  text: string;
  variable: string;
};

// A gesture may bind a sole effective coefficient. Several candidates
// require an explicit choice in the menu. Domain bounds, powers,
// subscripts in identifiers, existing substitutions and solver equations
// are not coefficients. A repeated number denotes separate occurrences.
export function functionConstants(s: Source, id: string): Constant[] {
  const result: Constant[] = [];
  const reserved = new Set(s.lines.join("\n").match(/[A-Za-z_]\w*/g));
  const visited = new Set([id]);
  for (const key of visited) {
    const q = s.byId.get(key);
    if (!q || q.section !== "objects") continue;
    for (const parent of parentsOf(s, q)) visited.add(parent);
    if (!["Function", "FunctionGraph", "ParametricCurve", "Parametric"].includes(q.kind)) continue;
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
        result.push({curve: key, arg, expr, start, text, variable});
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
    throw Error("함수식이 바뀌었습니다. 점을 다시 선택하세요.");
  const args = row.positional.slice();
  args[arg] = '"' + expr.slice(0, start) + "(${" + variable + "})" + expr.slice(start + text.length) + '"';
  source.lines[row.index] = formatRow(row, {}, args);
  const first = source.rows[0].index;
  // Distinguish multiple terms from one curve in the drive menu and
  // inspector, including when their current values happen to be equal.
  const index = variable.slice(("coef_" + curve).length);
  const suffix = "의 상수" + (index ? " " + index : "");
  const name = curve.slice(0, 16 - suffix.length) + suffix;
  source.lines.splice(first, 0, "# " + variable + ": " + name, "@let: " + variable + " = " + text);
  return source.lines.join("\n");
}
