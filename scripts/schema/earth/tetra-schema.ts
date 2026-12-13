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
import {tone} from "../chemistry/crystal-schema.js";
const integer = {type: "integer"};
const index = {...integer, minimum: 0};
const shift = object({...position, u: integer, v: integer}, ["u", "v", "x", "y"]);
const unit = object({row: index, chain: index}, ["row", "chain"]);
export const tetrahedralNet = object(
  {
    type: {const: "tetrahedralNet"},
    ...layout,
    rows: {...integer, minimum: 1, maximum: 48},
    chains: {...integer, minimum: 1, maximum: 12},
    radius: positive,
    aspect: positive,
    rotation: number,
    inward: flag,
    trim: flag,
    style: {enum: ["spheres", "faces", "rods"]},
    oxygenRadius: positive,
    centerRadius: positive,
    dotRadius: {...number, minimum: 0},
    oxygenTone: tone,
    centerTone: tone,
    alternateTone: tone,
    faceFill: id,
    alternateFill: id,
    rodWidth: positive,
    shifts: list(shift),
    omitted: list(unit),
    caption: offsetLabel,
    annotations,
  },
  [...base, "rows", "chains", "radius"],
);
