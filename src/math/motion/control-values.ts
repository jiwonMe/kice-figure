import {numericExpression} from "../../workspace/numeric-expression.js";
import {inputWriter, type Drive, type Input} from "./inputs.js";
import {external, localPoint, numeric} from "./local.js";
import type {Source} from "../source.js";

export type ControlValue = {
  input: Input;
  name: string;
  value: number;
  step: number;
  unit?: string;
  kind?: "degrees" | "delta";
};

const titles: Record<string, string> = {
  x: "X",
  y: "Y",
  z: "Z",
  angle: "회전각",
  t: "경로 위치 t",
  m: "비율 m",
  n: "비율 n",
  factor: "배율",
  radius: "반지름",
  offset: "거리",
  a: "a",
};

/** Edit the same independent values as the chosen drag. An absolute value
 * for a support and a translation of an entire line have different units. */
export function controlValues(source: Source, id: string, drive: Drive): ControlValue[] {
  const selected = source.byId.get(id);
  const inputs = drive.inputs.slice();
  // The grab point of an oblique projection works in X,Z, with a separate
  // handle for depth. The input panel can expose all three together.
  if (
    selected &&
    localPoint(selected) === "space" &&
    !drive.support &&
    drive.name === id &&
    !inputs.some((v) => v.field === "y")
  )
    inputs.splice(1, 0, {owner: id, field: "y", value: +selected.fields.y});

  // A drag only needs one ratio parameter. For exact entry, let the
  // author type e.g. 2 : 3 without normalizing or replacing an expression.
  const fields: Input[] = [];
  for (const v of inputs) {
    const q = source.byId.get(v.owner);
    if (q?.kind === "Division" && v.field === "m" && numeric(q.fields.n) && numeric(q.fields.m)) {
      fields.push({...v, lo: 0.00001, hi: undefined}, {owner: v.owner, field: "n", value: +q.fields.n, lo: 0.00001});
    } else fields.push(v);
  }
  return fields.map((input): ControlValue => {
    const {owner, field, value, title, peer} = input;
    if (owner === "@") return {input, name: title ?? field, value, step: input.step ?? 0.01};
    const q = source.byId.get(owner);
    const prefix = owner === id ? "" : owner + " ";
    const name = prefix + (titles[field] ?? field);
    if (peer) return {input, name: "이동량 Δ" + field.toUpperCase(), value: 0, step: 0.01, kind: "delta"};
    if (field === "angle") {
      if (q?.kind === "ArcEnd")
        return {input, name, unit: "°", value: (value * 180) / Math.PI, kind: "degrees", step: 1};
      return {input, name, unit: "°", value, step: 1};
    }
    if (q?.kind === "Point3D")
      return {input, name: prefix + ({x: "공간 X", y: "깊이 Y", z: "높이 Z"}[field] ?? field), value, step: 0.01};
    return {input, name, value, step: field === "t" ? 0.005 : 0.01};
  });
}

export function writeControlValues(source: Source, controls: ControlValue[], raw: (string | undefined)[]) {
  const ratios = new Map<string, number>();
  const values = controls.map(({input, name, value, kind}, index) => {
    const text = raw[index]?.trim();
    const parsed = text ? numericExpression(text) : value;
    if (parsed === undefined) throw Error(name + "에 숫자나 계산식을 입력하세요.");
    const number =
      parsed === value
        ? input.value
        : kind === "degrees"
          ? (parsed * Math.PI) / 180
          : kind === "delta"
            ? input.value + parsed
            : parsed;
    if (!Number.isFinite(number)) throw Error(name + " 값이 너무 큽니다.");
    const {owner, field, lo, hi} = input;
    if (number !== input.value && ((lo != null && number < lo) || (hi != null && number > hi))) {
      if (lo != null && hi != null) throw Error(name + "에 " + lo + " 이상 " + hi + " 이하로 입력하세요.");
      throw Error(name + "에 " + (lo != null ? lo + " 이상" : hi + " 이하") + "로 입력하세요.");
    }
    if (field === "m") ratios.set(owner, number);
    if (field === "n" && ratios.get(owner) === number) {
      const q = source.byId.get(owner);
      if (q?.kind === "Division" && external(q)) throw Error("외분비의 두 값은 서로 달라야 합니다.");
    }
    return number;
  });
  if (values.every((v, i) => v === controls[i].input.value)) return;
  return inputWriter(
    source,
    controls.map((c) => c.input),
  )(values);
}
