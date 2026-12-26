import { t as tr } from '../../i18n/index.js';
/** A bounded expression grammar shared by the inspector, renderer and AI.
 * Parse once per drawing. TeX and sampled points come from the same tree.
 * Input never enters the JavaScript, Vega or KICEDraw expression evaluators. */
type Eval = (x: number, k: number) => number;
type Node = {run: Eval; tex: string; level: number; digit?: boolean};
const unary = new Map<string, (n: number) => number>([
  ["sin", Math.sin],
  ["cos", Math.cos],
  ["tan", Math.tan],
  ["sec", (v) => 1 / Math.cos(v)],
  ["asin", Math.asin],
  ["acos", Math.acos],
  ["atan", Math.atan],
  ["log", Math.log],
  ["ln", Math.log],
  ["exp", Math.exp],
  ["abs", Math.abs],
  // Exact roots at trig endpoints can land just below zero in binary.
  ["sqrt", (v) => Math.sqrt(v < 0 && v >= -1e-12 ? 0 : v)],
]);
const paren = (a: Node, min: number) => (a.level < min ? "\\left(" + a.tex + "\\right)" : a.tex);
const expr = (tex: string, run: Eval, level = 5, digit = false): Node => ({tex, run, level, digit});
export function sectionExpression(source: string) {
  if (typeof source !== "string" || source.length > 224) throw Error(tr('함수식은 224자 이내로 입력하세요.'));
  const s = source
    .trim()
    .replaceAll("²", "^2")
    .replaceAll("³", "^3")
    .normalize("NFKC")
    .replaceAll("π", " pi ")
    .replaceAll("√", "sqrt")
    .replaceAll("−", "-")
    .replace(/[×·]/g, "*")
    .replaceAll("÷", "/")
    .replaceAll("**", "^")
    .toLowerCase();
  let i = 0;
  const skip = () => {
    while (/\s/.test(s[i] ?? "")) i++;
  };
  const take = (t: string) => {
    skip();
    if (!s.startsWith(t, i)) return false;
    i += t.length;
    return true;
  };
  const fail = (why: string): never => {
    throw Error(tr('함수식 {0}번째 문자 · {1}', (i + 1), why));
  };
  function group(): Node {
    const value = sum();
    if (!take(")")) fail(tr('닫는 괄호가 필요합니다.'));
    return value;
  }
  function atom(): Node {
    if (take("(")) return group();
    const n = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/.exec(s.slice(i))?.[0];
    if (n) {
      i += n.length;
      const v = Number(n);
      if (!Number.isFinite(v)) fail(tr('유한한 수를 입력하세요.'));
      return expr(n.replace(/e([+-]?\d+)/, "\\cdot10^{$1}"), () => v, 5, true);
    }
    const id = /^[a-z]+/.exec(s.slice(i))?.[0];
    if (!id) return fail(tr('수, x, k 또는 함수가 필요합니다.'));
    i += id.length;
    if (id === "x") return expr(id, (x) => x);
    if (id === "k") return expr(id, (_, k) => k);
    if (id === "pi") return expr("\\pi ", () => Math.PI);
    if (id === "e") return expr(id, () => Math.E);
    const f = unary.get(id);
    if (!f) return fail(tr('알 수 없는 기호 ‘{0}’입니다. 곱셈에는 *를 쓰세요.', id));
    if (!take("(")) return fail(tr('{0}(x)와 같이 괄호를 넣으세요.', id));
    const v = group();
    const run: Eval = (x, k) => f(v.run(x, k));
    if (id === "sqrt") return expr("\\sqrt{" + v.tex + "}", run);
    if (id === "abs") return expr("\\left|" + v.tex + "\\right|", run);
    if (id === "exp") return expr("e^{" + v.tex + "}", run, 4);
    return expr("\\" + id.replace(/^a(sin|cos|tan)$/, "arc$1").replace("log", "ln") + " " + paren(v, 4), run, 4);
  }
  function power(): Node {
    if (take("-")) {
      const a = power();
      return expr("-" + paren(a, 4), (x, k) => -a.run(x, k), 3);
    }
    if (take("+")) return power();
    const a = atom();
    if (!take("^")) return a;
    const b = power();
    return expr(paren(a, 5) + "^{" + b.tex + "}", (x, k) => a.run(x, k) ** b.run(x, k), 4);
  }
  function product() {
    let n = power();
    while (true) {
      const divide = take("/");
      if (!divide && !take("*") && !/[a-z(]/.test(s[i] ?? "")) return n;
      const a = n,
        b = power();
      if (divide) n = expr("\\frac{" + a.tex + "}{" + b.tex + "}", (x, k) => a.run(x, k) / b.run(x, k));
      else n = expr(paren(a, 2) + (b.digit ? "\\cdot " : " ") + paren(b, 4), (x, k) => a.run(x, k) * b.run(x, k), 2);
    }
  }
  function sum() {
    let n = product();
    while (true) {
      const minus = take("-");
      if (!minus && !take("+")) return n;
      const a = n,
        b = product();
      n = expr(
        a.tex + (minus ? "-" : "+") + paren(b, b.tex.startsWith("-") ? 4 : minus ? 2 : 1),
        (x, k) => a.run(x, k) + (minus ? -1 : 1) * b.run(x, k),
        1,
      );
    }
  }
  const root = sum();
  if (i !== s.length) fail(tr('연산자나 괄호를 확인하세요.'));
  return {value: root.run, tex: "$y=" + root.tex + "$"};
}
