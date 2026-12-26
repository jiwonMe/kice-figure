import { t } from "../i18n/index.js";
import type {RecordNode} from "../workspace/figure-path.js";

const dict = (v: unknown): v is RecordNode => !!v && typeof v === "object" && !Array.isArray(v);
export function check(v: unknown, keys: string[], what: string): asserts v is RecordNode {
  if (!dict(v) || Object.keys(v).some((k) => !keys.includes(k)))
    throw Error(t('{0}에 사용할 수 있는 항목은 {1}입니다.', what, keys.join(", ")));
}
export function number(v: unknown) {
  if (typeof v !== "number" || !Number.isFinite(v)) throw Error(t('수학 작도의 수치는 숫자로 입력하세요.'));
  return v;
}
export function text(v: unknown) {
  if (typeof v !== "string" || v.length > 1200 || /[\r\n]/.test(v))
    throw Error(t('수학 작도 항목은 짧은 한 줄로 입력하세요.'));
  return v;
}
export function list(v: unknown) {
  if (!Array.isArray(v) || v.length > 200) throw Error(t('수학 작도에는 200개 이내의 배열을 사용하세요.'));
  return v.map(text);
}
export function entries(v: unknown) {
  if (v === undefined) return [];
  if (!dict(v) || Object.keys(v).length > 200) throw Error(t('수학 작도에는 객체 ID와 값의 쌍을 지정하세요.'));
  return Object.entries(v);
}
