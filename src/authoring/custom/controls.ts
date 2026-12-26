import { t } from "../../i18n/index.js";
import {
  choice,
  ensure,
  flag,
  integer,
  keys,
  names,
  numberField,
  numbers,
  object,
  rows,
  shortText,
  type Field,
  type Value,
} from "../fields.js";
import {cells} from "../matrix.js";
import {identifier} from "./binding.js";

export const controlTypes = [
  "Number",
  "Integer",
  "Slider",
  "TextInput",
  "Select",
  "Toggle",
  "Names",
  "Numbers",
  "Data",
  "TableInput",
] as const;
export type Control = (typeof controlTypes)[number];
export const isControl = (key: string): key is Control => (controlTypes as readonly string[]).includes(key);
export function readControl(id: string, type: Control, p: Record<string, unknown>, state: Record<string, unknown>) {
  keys(
    p,
    [
      "label",
      "value",
      "default",
      "min",
      "max",
      "step",
      "integer",
      "options",
      "hint",
      "columns",
      "maxColumns",
      "itemLength",
    ],
    id + " 입력",
  );
  let key = id;
  if (object(p.value)) {
    keys(p.value, ["$bindState", "$state"], id + " 연결");
    const path = p.value.$bindState ?? p.value.$state;
    ensure(typeof path === "string" && /^\/?[^/]+$/.test(path), t('입력마다 최상위 경로 한 개를 연결하세요.'));
    key = path.replace(/^\//, "");
  }
  identifier(key, "입력 이름");
  ensure(!["i", "item", "pi", "PI", "π"].includes(key), t('i, item, pi는 계산용 이름입니다. 입력 이름을 바꿔 주세요.'));
  const name = shortText("입력 제목", "", 46, 1).read(p.label ?? key);
  const initial = Object.hasOwn(state, key) ? state[key] : (p.default ?? p.value);
  ensure(initial !== undefined && !object(initial), t('{0}의 시작값을 state에 지정하세요.', name));
  const count = (v: unknown, base: number, min = 0, max = 80) =>
    integer(name + " 개수", base, min, max).read(v ?? base);
  const num = (v: unknown, base: number) => numberField(name, base, -1e6, 1e6).read(v ?? base);
  function build(): Field {
    if (["Number", "Slider", "Integer"].includes(type)) {
      let ceiling = p.max;
      if (object(ceiling)) {
        keys(ceiling, ["$state"], name + " 최댓값");
        ensure(typeof ceiling.$state === "string", t('{0} 최댓값에 연결할 속성을 지정하세요.', name));
        const ref = ceiling.$state.replace(/^\//, "");
        ensure(ref !== key && Object.hasOwn(state, ref), t('{0} 최댓값에 다른 속성을 연결하세요.', name));
        ceiling = state[ref];
      }
      const min = num(p.min, type === "Slider" ? 0 : -100000),
        max = num(ceiling, type === "Slider" ? 100 : 100000);
      ensure(min < max, t('{0}의 최솟값은 최댓값보다 작아야 합니다.', name));
      const whole = type === "Integer" || p.integer === true;
      const field = numberField(name, 0, min, max, whole);
      if (type === "Slider") {
        const step = num(p.step, whole ? 1 : Math.min(1, (max - min) / 100));
        ensure(
          step > 0 && step <= max - min && (!whole || Number.isInteger(step)),
          t('{0} 슬라이더의 간격을 확인하세요.', name),
        );
        field.slider = step;
      }
      return field;
    }
    if (type === "Toggle") return flag(name, false);
    if (type === "Select") {
      const pairs = Array.isArray(p.options)
        ? p.options.map((v) => [String(v), v])
        : object(p.options)
          ? Object.entries(p.options)
          : [];
      ensure(pairs.length >= 1 && pairs.length <= 32, t('{0}의 선택지 1~32개가 필요합니다.', name));
      const options: Record<string, string> = {};
      for (const [val, label] of pairs) {
        ensure(
          typeof val === "string" &&
            !Object.hasOwn(Object.prototype, val) &&
            val !== "prototype" &&
            !Object.hasOwn(options, val),
          t('중복되지 않는 선택지 키가 필요합니다.'),
        );
        options[shortText(name, "", 36, 1).read(val)] = shortText(name, "", 50, 1).read(label);
      }
      return choice(name, options, Object.keys(options)[0]);
    }
    if (type === "TextInput") {
      const max = count(p.max, 50, 1, 200);
      return shortText(name, "", max, count(p.min, 0, 0, max));
    }
    const max = count(p.max, 20, 1, type === "Data" || type === "TableInput" ? 48 : 80);
    const min = count(p.min, 1, 0, max);
    const length = count(p.itemLength, 24, 1, 120);
    if (type === "Names") return names(name, [], min, max, length);
    if (type === "Numbers") return numbers(name, [], min, max);
    if (type === "TableInput") return cells(name, [], min, max, count(p.maxColumns, 12, 1, 16), length);
    ensure(type === "Data", t('입력 종류를 확인하세요.'));
    return rows(
      name,
      [],
      min,
      max,
      p.columns === undefined ? undefined : count(p.columns, 2, 1, 16),
      p.maxColumns === undefined ? undefined : count(p.maxColumns, 4, 1, 16),
    );
  }
  const field = build();
  field.sample = field.read(initial);
  field.optional = true;
  if (p.hint !== undefined) field.hint = shortText("도움말", "", 140).read(p.hint);
  return {key, field};
}

export function controlFromField(key: string, f: Field, label = f.label, sample: Value = f.sample) {
  const type: Control = (
    {
      text: "TextInput",
      number: f.slider ? "Slider" : "Number",
      integer: f.slider ? "Slider" : "Integer",
      names: "Names",
      numbers: "Numbers",
      flag: "Toggle",
      choice: "Select",
      rows: "Data",
      cells: "TableInput",
    } as const
  )[f.kind];
  const props = {
    label,
    value: {$bindState: "/" + key},
    ...Object.fromEntries(
      Object.entries(f).filter(
        ([k, v]) =>
          ["min", "max", "options", "columns", "itemLength", "maxColumns", "hint"].includes(k) && v !== undefined,
      ),
    ),
    ...(f.slider ? {step: f.slider, integer: f.kind === "integer"} : {}),
  };
  return {element: {type, props}, sample};
}
