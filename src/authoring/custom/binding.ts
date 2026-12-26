import { t } from "../../i18n/index.js";
import {ensure, keys, object} from "../fields.js";
import {calculate, type Scope} from "./calculation.js";
import {clean} from "../model.js";

export function directState(value: unknown) {
  if (!object(value)) return;
  const key = value.$state ?? value.$bindState;
  if (typeof key === "string" && /^\/?[\p{L}_][\p{L}\p{N}_-]*$/u.test(key)) return key.replace(/^\//, "");
}

export function identifier(value: unknown, where = "이름"): asserts value is string {
  ensure(
    typeof value === "string" &&
      /^[\p{L}_][\p{L}\p{N}_-]{0,47}$/u.test(value) &&
      !Object.hasOwn(Object.prototype, value) &&
      value !== "prototype",
    t('{0}에는 글자로 시작하는 짧은 이름을 쓰세요.', where),
  );
}
function lookup(source: unknown, raw: unknown) {
  ensure(typeof raw === "string" && raw.length <= 160, t('참조할 입력 경로가 필요합니다.'));
  const path = raw.replace(/^\//, "");
  let v = source;
  for (const k of path ? path.split("/") : []) {
    if (Array.isArray(v)) {
      ensure(/^(?:0|[1-9]\d*)$/.test(k) && +k < v.length, t('목록 경로 {0}의 순번을 확인하세요.', raw));
      v = v[+k];
    } else {
      identifier(k, "연결 이름");
      ensure(object(v) && Object.hasOwn(v, k), t('연결할 {0} 입력값이 없습니다.', raw));
      v = v[k];
    }
  }
  ensure(v !== undefined && v !== null, t('참조할 값이 없습니다. 반복 안에서만 항목과 순번을 읽을 수 있습니다.'));
  return v;
}
export function logic(value: unknown) {
  ensure(
    typeof value === "boolean" || typeof value === "number",
    t('표시 조건에는 켜짐 여부나 수식의 비교 결과를 넣으세요.'),
  );
  return !!value;
}
function format(raw: string, s: Scope) {
  const result = raw.replace(/\$?\{([^{}]+)\}/gu, (_, str: string) => {
    const key = str.trim();
    const val =
      key === "item"
        ? s.item
        : key === "i"
          ? s.i
          : key.startsWith("item/")
            ? lookup(s.item, key.slice(5))
            : key.startsWith("/") || Object.hasOwn(s.state, key)
              ? lookup(s.state, key)
              : calculate(key, s);
    ensure(["number", "boolean", "string"].includes(typeof val), t('글자에는 값 하나만 넣을 수 있습니다.'));
    return String(typeof val === "number" ? clean(val) : val);
  });
  ensure(result.length <= 600, t('표시할 글자를 더 짧게 줄여 주세요.'));
  return result;
}
export function bind(v: unknown, s: Scope): unknown {
  if (!s.budget) s = {...s, budget: {remaining: 24000}};
  ensure(--s.budget!.remaining >= 0, t('값 연결이 너무 많습니다. 반복 수를 줄여 주세요.'));
  if (Array.isArray(v)) return v.map((item) => bind(item, s));
  if (!object(v)) return v;
  const tag = Object.keys(v).find((key) => key.startsWith("$"));
  if (!tag) return Object.fromEntries(Object.entries(v).map(([k, value]) => [k, bind(value, s)]));
  if (tag === "$map") {
    keys(v, ["$map", "value"], "반복 목록");
    ensure(Object.hasOwn(v, "value"), t('목록에 넣을 값을 지정하세요.'));
    return repeatScopes(v.$map, s).map((item) => bind(v.value, item));
  }
  if (tag === "$if") {
    if (object(v.$if) && "then" in v.$if && "else" in v.$if && !("then" in v) && !("else" in v)) {
      keys(v, ["$if"], "조건식");
      const {then, else: other, ...test} = v.$if;
      return bind(
        {$if: Object.keys(test).length === 1 && "condition" in test ? test.condition : test, then, else: other},
        s,
      );
    }
    keys(v, ["$if", "then", "else"], "조건식");
    ensure("then" in v && "else" in v, t('조건식의 두 가지 결과를 모두 지정하세요.'));
    return bind(logic(bind(v.$if, s)) ? v.then : v.else, s);
  }
  keys(v, [tag, "eq", "ne", "neq", "not"], "값 연결");
  const raw = v[tag];
  let result: unknown;
  if (tag === "$state" || tag === "$bindState") {
    ensure(typeof raw === "string" && raw !== "" && raw !== "/", t('입력값 한 개를 지정하세요.'));
    result = lookup(s.state, raw);
  } else if (tag === "$item") result = lookup(s.item, raw);
  else if (tag === "$index") {
    ensure(s.i !== undefined && raw === true, t('순번은 반복 안에서만 사용할 수 있습니다.'));
    result = s.i;
  } else if (tag === "$calc") result = calculate(raw, s);
  else if (tag === "$template") {
    ensure(typeof raw === "string", t('표시할 문장이 필요합니다.'));
    result = format(raw, s);
  } else throw Error(t('{0} 연결은 사용할 수 없습니다.', tag));
  if ("eq" in v) result = result === bind(v.eq, s);
  if ("ne" in v || "neq" in v) result = result !== bind(v.ne ?? v.neq, s);
  if (v.not === true) result = !logic(result);
  return result;
}
export function repeatScopes(repeat: unknown, s: Scope): Scope[] {
  if (repeat === undefined) return [s];
  let source: unknown;
  if (object(repeat) && "statePath" in repeat) {
    keys(repeat, ["statePath", "key"], "반복");
    source = lookup(s.state, repeat.statePath);
  } else if (object(repeat) && "count" in repeat) {
    keys(repeat, ["count"], "반복 수");
    source = bind(repeat.count, s);
  } else source = bind(repeat, s);
  if (Array.isArray(source)) {
    ensure(source.length <= 80, t('한 번에 반복할 수 있는 항목은 80개입니다.'));
    return source.map((item, i) => ({...s, item, i}));
  }
  ensure(
    typeof source === "number" && Number.isInteger(source) && source >= 0 && source <= 80,
    t('반복 수는 0~80 사이의 정수로 지정하세요.'),
  );
  return Array.from({length: source}, (_, i) => ({...s, item: i, i}));
}
