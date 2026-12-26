import { t as tr } from '../i18n/index.js';
/** One bounded input description drives the workbench, the model's contract
 * and local validation. Examples never silently replace required data. */
export type Cell = string | number | boolean;
export type Value = Cell | number[] | string[] | number[][] | string[][];
export type Field<T extends Value = Value> = {
  label: string;
  kind: "number" | "integer" | "text" | "choice" | "flag" | "numbers" | "names" | "rows" | "cells";
  sample: T;
  optional?: boolean;
  min?: number;
  max?: number;
  options?: Record<string, string>;
  columns?: number;
  maxColumns?: number;
  itemLength?: number;
  slider?: number;
  hint?: string;
  read: (value: unknown) => T;
};
export type Fields = Record<string, Field>;
export type Input<F extends Fields> = {[K in keyof F]: ReturnType<F[K]["read"]>};
export const optional = <T extends Value>(q: Field<T>): Field<T> => ({...q, optional: true});
export function ensure(test: unknown, reason: string): asserts test {
  if (!test) throw Error(reason);
}
export const object = (q: unknown): q is Record<string, unknown> =>
  q !== null && typeof q === "object" && !Array.isArray(q);
export function keys(q: unknown, allowed: string[], label: string): asserts q is Record<string, unknown> {
  ensure(object(q), tr('{0} 형식을 확인하세요.', label));
  const extra = Object.keys(q).filter((k) => !allowed.includes(k));
  ensure(!extra.length, tr('{0}에서 지원하지 않는 항목입니다. {1}', label, extra.slice(0, 3).join(", ").slice(0, 140)));
}
function numeric(v: unknown) {
  if (typeof v === "string") v = v.normalize("NFKC").replaceAll("−", "-");
  return typeof v === "number"
    ? v
    : typeof v === "string" && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim())
      ? Number(v)
      : NaN;
}
export function numberField(label: string, sample: number, min: number, max: number, integer = false): Field<number> {
  return {
    kind: integer ? "integer" : "number",
    label,
    sample,
    min,
    max,
    read(v) {
      const n = numeric(v);
      ensure(
        Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)),
        tr('{0} 항목에는 {1}~{2} 사이의 {3}를 입력하세요.', label, min, max, (integer ? tr('정수') : tr('수'))),
      );
      return n;
    },
  };
}
export const integer = (label: string, sample: number, min: number, max: number) =>
  numberField(label, sample, min, max, true);
export function flag(label: string, sample: boolean): Field<boolean> {
  return optional({
    label,
    kind: "flag",
    sample,
    read(v) {
      ensure(v === true || v === false || v === "true" || v === "false", tr('{0} 항목의 켜짐 여부를 확인하세요.', label));
      return v === true || v === "true";
    },
  });
}
export function choice<const T extends string>(
  label: string,
  options: Record<T, string>,
  sample: NoInfer<T>,
): Field<T> {
  return optional<T>({
    kind: "choice",
    label,
    sample,
    options,
    read(v) {
      const k =
        typeof v === "string" && Object.hasOwn(options, v)
          ? v
          : (Object.keys(options) as T[]).find((k) => options[k] === v);
      ensure(k !== undefined, tr('{0} 항목은 {1} 중 하나를 선택하세요.', label, Object.keys(options).join(", ")));
      return k as T;
    },
  });
}
export function shortText(label: string, sample: string, max = 26, min = 0): Field<string> {
  return {
    kind: "text",
    label,
    sample,
    min,
    max,
    read(v) {
      const t = typeof v === "number" || typeof v === "string" ? String(v).normalize("NFC").trim() : undefined;
      ensure(
        t !== undefined &&
          t.length >= min &&
          t.length <= max &&
          !/[\x00-\x1f\x7f]/.test(t) &&
          !/(?:https?:\/\/|javascript:|data:|<\/?(?:svg|script|iframe)\b)/i.test(t),
        tr('{0} 항목은 한 줄에 {1}{2}자까지 쓸 수 있습니다.', label, (min ? min + "~" : tr('최대 ')), max),
      );
      return t;
    },
  };
}
function list(v: unknown, label: string, min: number, max: number, separator: RegExp) {
  const items = Array.isArray(v) ? v : typeof v === "string" && v.trim() ? v.trim().split(separator) : [];
  ensure(items.length >= min && items.length <= max, tr('{0} 항목은 {1}~{2}개가 필요합니다.', label, min, max));
  return items;
}
export function names(label: string, sample: string[], min = 1, max = 12, length = 12): Field<string[]> {
  const cell = shortText(label, "", length);
  return {
    kind: "names",
    itemLength: length,
    label,
    sample,
    min,
    max,
    read(v) {
      return list(v, label, min, max, /[,\n\t]/).map(cell.read);
    },
  };
}
export function numbers(label: string, sample: number[], min = 1, max = 25): Field<number[]> {
  return {
    kind: "numbers",
    label,
    sample,
    min,
    max,
    read(v) {
      const a = list(v, label, min, max, /[\s,]+/).map(numeric);
      ensure(
        a.every((n) => Number.isFinite(n) && Math.abs(n) <= 1000000),
        tr('{0}의 수를 확인하세요. 절댓값이 100만 이하인 수를 쓸 수 있습니다.', label),
      );
      return a;
    },
  };
}
export function rows(
  label: string,
  sample: number[][],
  min = 1,
  max = 24,
  columns?: number,
  maxColumns?: number,
): Field<number[][]> {
  return {
    kind: "rows",
    label,
    sample,
    min,
    max,
    columns,
    ...(maxColumns && {maxColumns}),
    read(v) {
      const lines = list(v, label, min, max, /\r?\n|;/);
      const data = lines.map((row) => numbers(label, [], columns ?? 1, columns ?? maxColumns ?? 16).read(row));
      ensure(
        data.every((row) => row.length === data[0].length),
        tr('{0}의 행마다 같은 개수의 수를 입력하세요.', label),
      );
      return data;
    },
  };
}
export function describeField(f: Field) {
  const format = f.options
    ? Object.keys(f.options).join("|")
    : f.kind === "cells"
      ? "string[][]"
      : f.kind === "rows"
        ? "number[][]"
        : f.kind === "numbers"
          ? "number[]"
          : f.kind === "names"
            ? "string[]"
            : f.kind === "flag"
              ? "boolean"
              : f.kind;
  const bounds =
    f.min === undefined ? "" : "(" + f.min + ".." + f.max + (f.columns ? " rows × " + f.columns : "") + ")";
  return (f.optional ? "?" : "") + format + bounds + " " + f.label;
}
export function readFields<F extends Fields>(fields: F, values: unknown) {
  keys(values, Object.keys(fields), "요소의 속성");
  const result: Record<string, Value> = {};
  for (const [k, f] of Object.entries(fields)) {
    const v = Object.hasOwn(values, k) ? values[k] : undefined;
    ensure(v !== undefined || f.optional, tr('{0} 값을 넣어 주세요. ({1})', f.label, k));
    result[k] = f.read(v === undefined ? structuredClone(f.sample) : v);
  }
  return result as Input<F>;
}
