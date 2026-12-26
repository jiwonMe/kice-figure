import { t as tr } from "../../i18n/index.js";
import {ensure} from "../fields.js";

/** A deliberately small arithmetic grammar. Only numbers and numeric
 * array indices enter the evaluator. No property access or JS execution. */
type Fn = {arity: number | [number, number]; run: (...a: number[]) => number};
const unary: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  sqrt: Math.sqrt,
  sign: Math.sign,
  round: Math.round,
  exp: Math.exp,
  log: Math.log,
  rad: (x) => (x * Math.PI) / 180,
  deg: (x) => (x * 180) / Math.PI,
  sind: (x) => Math.sin((x * Math.PI) / 180),
  cosd: (x) => Math.cos((x * Math.PI) / 180),
};
const functions: Record<string, Fn> = {
  ...Object.fromEntries(Object.entries(unary).map(([k, run]) => [k, {arity: 1, run}])),
  min: {arity: [1, 20], run: Math.min},
  max: {arity: [1, 20], run: Math.max},
  hypot: {arity: [1, 8], run: Math.hypot},
  atan2: {arity: 2, run: Math.atan2},
  pow: {arity: 2, run: Math.pow},
  clamp: {arity: 3, run: (v, a, b) => Math.min(b, Math.max(a, v))},
};
const prec: Record<string, number> = {
  "==": 1,
  "!=": 1,
  "<": 1,
  ">": 1,
  "<=": 1,
  ">=": 1,
  "+": 2,
  "-": 2,
  "*": 3,
  "/": 3,
  "%": 3,
  "^": 4,
};
function checked(v: unknown): number {
  ensure(
    typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e12,
    tr('유한한 수가 필요합니다. 입력값과 나눗셈, 제곱근을 확인하세요.'),
  );
  return v;
}
function apply(a: number, op: string, b: number) {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return a / b;
    case "%":
      return a % b;
    case "^":
      return a ** b;
    case "<":
      return +(a < b);
    case ">":
      return +(a > b);
    case "<=":
      return +(a <= b);
    case ">=":
      return +(a >= b);
    case "==":
      return +(a === b);
    case "!=":
      return +(a !== b);
    default:
      throw Error(tr('지원하지 않는 연산 기호입니다.'));
  }
}
export type Scope = {state: Record<string, unknown>; i?: number; item?: unknown; budget?: {remaining: number}};
export function calculate(raw: unknown, {state, i, item}: Scope) {
  ensure(typeof raw === "string" && raw.length >= 1 && raw.length <= 240, tr('수식의 길이는 1~240자입니다.'));
  const expr = raw.replaceAll("−", "-").replaceAll("×", "*").replaceAll("÷", "/").trim();
  const token =
    /\s*(?:([0-9]+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[\p{L}_][\p{L}\p{N}_]*|==|!=|<=|>=|[+*/^%<>()\-,\[\]])/uy;
  const t: string[] = [];
  for (let offset = 0; offset < expr.length; ) {
    token.lastIndex = offset;
    const m = token.exec(expr);
    ensure(m, tr('수식의 {0}번째 글자를 확인하세요.', (offset + 1)));
    t.push(m[0].trim());
    offset = token.lastIndex;
  }
  let pos = 0;
  const eat = (key: string) => {
    ensure(t[pos] === key, tr('수식에서 {0} 기호가 필요합니다.', key));
    pos++;
  };
  const read = (level = 1): number => {
    const key = t[pos++];
    ensure(key, tr('수식에 값이 빠져 있습니다.'));
    let n: number;
    if (key === "-" || key === "+") n = (key === "-" ? -1 : 1) * read(4);
    else if (key === "(") {
      n = read();
      eat(")");
    } else if (/^[0-9.]/.test(key)) n = +key;
    else if (t[pos] === "(") {
      pos++;
      if (key === "len") {
        const k = t[pos++],
          v = k === "item" ? item : Object.hasOwn(state, k) ? state[k] : undefined;
        ensure(Array.isArray(v) || typeof v === "string", tr('len에는 목록이나 문자열 입력 이름을 넣으세요.'));
        n = v.length;
      } else {
        ensure(Object.hasOwn(functions, key), tr('{0} 함수는 지원하지 않습니다.', key));
        const fn = functions[key],
          args = [read()];
        while (t[pos] === ",") {
          pos++;
          args.push(read());
        }
        const [lo, hi] = Array.isArray(fn.arity) ? fn.arity : [fn.arity, fn.arity];
        ensure(args.length >= lo && args.length <= hi, tr('{0}의 인수 개수를 확인하세요.', key));
        n = fn.run(...args);
      }
      eat(")");
    } else {
      let v =
        key === "i"
          ? i
          : key === "item"
            ? item
            : ["pi", "PI", "π"].includes(key)
              ? Math.PI
              : Object.hasOwn(state, key)
                ? state[key]
                : undefined;
      ensure(v !== undefined, tr('{0} 값을 찾을 수 없습니다.', key));
      while (t[pos] === "[") {
        pos++;
        const index = read();
        eat("]");
        ensure(
          Array.isArray(v) && Number.isInteger(index) && index >= 0 && index < v.length,
          tr('{0} 목록의 순번을 확인하세요. 첫 번째는 0입니다.', key),
        );
        v = v[index];
      }
      n = typeof v === "boolean" ? Number(v) : checked(v);
    }
    checked(n);
    while (Object.hasOwn(prec, t[pos]) && prec[t[pos]] >= level) {
      const op = t[pos++],
        right = read(prec[op] + (op === "^" ? 0 : 1));
      n = checked(apply(n, op, right));
    }
    return n;
  };
  const value = read();
  ensure(pos === t.length, tr('수식 {0}에서 {1} 앞의 연산 기호를 확인하세요.', expr, (t[pos] ?? "")));
  return value;
}
