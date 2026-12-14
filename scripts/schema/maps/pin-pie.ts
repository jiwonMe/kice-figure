import {inkPattern, positive, number, flag, fraction, object, id} from "../diagram-schema.js";
const rows = (items: object) => ({type: "array", items, minItems: 2, maxItems: 10});
export const pieStyle = object(
  {
    series: rows(object({text: {type: "string"}, fill: id, pattern: inkPattern}, ["text", "fill"])),
    radius: positive,
    hole: {...fraction, maximum: 0.85},
    fontSize: positive,
    strokeWidth: positive,
    display: {enum: ["percent", "value", "none"]},
    decimals: {type: "integer", minimum: 0, maximum: 3},
    legend: object({x: number, y: number, fontSize: positive, spacing: {...number, minimum: 0}}, ["x", "y"]),
  },
  ["series", "radius"],
);
export const pinPie = object(
  {
    dx: number,
    dy: number,
    radius: positive,
    start: number,
    center: object({text: {type: "string"}, fontSize: positive, leading: positive}, ["text"]),
    slices: rows(
      object(
        {
          value: {...number, minimum: 0},
          text: {type: "string"},
          dx: number,
          dy: number,
          at: fraction,
          depth: fraction,
          leader: flag,
          elbow: number,
        },
        ["value"],
      ),
    ),
  },
  ["dx", "dy", "slices"],
);
