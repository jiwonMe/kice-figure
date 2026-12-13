import {
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
import {tone} from "./crystal-schema.js";
const zero = {...number, minimum: 0};
const style = object({id, radius: positive, tone, strokeWidth: zero, dot: zero}, ["id", "radius"]);
const node = object({id, ...position, style: id, parity: {enum: ["odd", "even"]}, label: offsetLabel}, [
  "id",
  "x",
  "y",
]);
const dash = list(positive, 1);
const bond = object({from: id, to: id, strokeWidth: positive, dash, hollow: flag}, ["from", "to"]);
const layers = object(
  {
    ...position,
    count: {type: "integer", minimum: 1, maximum: 32},
    stagger: object(position, ["x", "y"]),
    guides: flag,
    tolerance: zero,
    strokeWidth: positive,
    dash,
  },
  ["x", "y", "count"],
);
export const latticeNetwork = object(
  {
    type: {const: "latticeNetwork"},
    ...layout,
    styles: list(style, 1),
    nodes: list(node, 1),
    bonds: list(bond),
    layers,
    scale: positive,
    rotation: number,
    caption: offsetLabel,
    annotations,
  },
  [...base, "styles", "nodes"],
);
