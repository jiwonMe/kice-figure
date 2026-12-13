import {
  annotations,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../../diagram-schema.js";

const point = object(position, ["x", "y"]);
const at = {...number, minimum: -1, maximum: 1};
const anchor = {
  oneOf: [
    point,
    object({edge: {enum: ["top", "left", "bottom", "right"]}, at}, ["edge"]),
    object({pole: {enum: ["first", "second"]}, side: {enum: ["front", "top", "bottom"]}, at}, ["pole"]),
  ],
};
const pole = object({label: offsetLabel, fill: id});
const line = object(
  {
    id,
    from: anchor,
    to: anchor,
    out: point,
    in: point,
    mirror: {enum: ["axis", "across", "both"]},
    reverse: flag,
    reverseAcross: flag,
    arrow: flag,
    at: fraction,
    headSize: positive,
    strokeWidth: positive,
  },
  ["id", "from", "to"],
);
export const fieldLines = object(
  {
    type: {const: "fieldLines"},
    ...layout,
    length: positive,
    span: positive,
    gap: positive,
    poleWidth: positive,
    shape: {enum: ["bar", "round", "point"]},
    angle: number,
    first: pole,
    second: pole,
    lines: list(line),
    frame: flag,
    arrows: flag,
    headSize: positive,
    poleStrokeWidth: positive,
    annotations,
  },
  [...base, "shape", "length", "span", "gap", "poleWidth", "lines"],
);
