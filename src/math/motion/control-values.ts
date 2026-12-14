import {parameter} from "../relations/locus.js";
import {numericExpression} from "../../workspace/numeric-expression.js";
import {inputsOf} from "../parameters.js";
import {normalized, snapSliders, inputWriter, type Drive, type Input} from "./inputs.js";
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
  // The counter-motion is part of a joint solve. Editing an isolated
  // coefficient here would silently displace a held point.
  if (drive.held) return [];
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
    if (input.relation)
      return {
        input,
        name: title!,
        value,
        step: field === "bearing" ? 1 : 0.01,
        ...(field === "bearing" && {unit: "°"}),
      };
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

/** Increment the displayed quantity. Slider ticks belong to a drag, not
 * to algebraic entry. Preserve an off-grid start until the first tick. */
export function offsetControl(
  {input, step}: ControlValue,
  start: number,
  ticks: number,
  keys: {shiftKey?: boolean; altKey?: boolean} = {},
) {
  if (!ticks) return start;
  const factor = keys.shiftKey ? 10 : keys.altKey ? 0.1 : 1;
  const n = start + ticks * step * factor;
  if (!Number.isFinite(n)) return start;
  const bounded = Math.max(input.lo ?? -Infinity, Math.min(input.hi ?? Infinity, +n.toPrecision(13)));
  return normalized(input, snapSliders([{...input, value: start}], [bounded])[0]);
}

/** Read an absolute value or a displacement from a provisional diagram.
 * Its projection may have moved both endpoints without changing the original
 * drag setting, and an arc still stores radians in the drawing. */
export function displayedControl(source: Source, field: ControlValue) {
  const {owner, field: key, value} = field.input;
  const row = source.byId.get(owner);
  if (field.input.relation && row)
    return parameter(field.input.relation.track, {x: +row.positional[0], y: +row.positional[1]});
  const number =
    owner === "@"
      ? inputsOf(source).get(key)?.value
      : row?.kind === "FreePoint"
        ? Number(row.positional[key === "x" ? 0 : 1])
        : Number(row?.fields[key]);
  if (number == null || !Number.isFinite(number)) return field.value;
  return field.kind === "delta" ? number - value : field.kind === "degrees" ? (number * 180) / Math.PI : number;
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
