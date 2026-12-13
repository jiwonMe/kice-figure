import {splitAccessPath, type Transforms} from "vega";
import type {CrossingsTransform} from "../types.js";

function field(path: string) {
  return "datum" + splitAccessPath(path).map(key => "[" + JSON.stringify(key) + "]").join("");
}

// Interpolate where the difference of two piecewise-linear ordinates changes sign.
// Keep copies so an output such as "quantity" can reuse an input field name.
export function crossings(transform: CrossingsTransform, allocate: (purpose: string) => string): Transforms[] {
  const inputs = [transform.x, ...transform.fields];
  const current = inputs.map(() => allocate("ordinate"));
  const following = inputs.map(() => allocate("next"));
  const fraction = allocate("fraction");
  const [x, a, b] = current.map(field);
  const [nextX, nextA, nextB] = following.map(field);
  const delta = `(${a} - ${b})`, nextDelta = `(${nextA} - ${nextB})`;
  const t = field(fraction);
  const valid = [...current, ...following].map(key => `isNumber(${field(key)}) && isFinite(${field(key)})`);
  return [
    ...inputs.map((input, i) => ({type: "formula" as const, expr: field(input), as: current[i]})),
    {type: "window", ops: ["lead", "lead", "lead"], fields: current, params: [1, 1, 1], as: following},
    {type: "filter", expr: valid.join(" && ")},
    {type: "formula", expr: `${delta} / (${delta} - ${nextDelta})`, as: fraction},
    {type: "filter", expr: `isFinite(${t}) && inrange(${t}, [0,1])`},
    {type: "formula", expr: `lerp([${x},${nextX}], ${t})`, as: transform.as[0]},
    {type: "formula", expr: `lerp([${a},${nextA}], ${t})`, as: transform.as[1]},
    {type: "aggregate", groupby: transform.as}
  ];
}
