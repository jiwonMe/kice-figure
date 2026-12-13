import {
  annotations,
  base,
  count,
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
} from "../diagram-schema.js";
import {inkPattern} from "../diagram-schema.js";
const symbol = object(
  {
    ...position,
    id,
    kind: {enum: ["conifer", "broadleaf", "shrub", "mountain", "grain", "mineral"]},
    group: id,
    width: positive,
    height: positive,
    angle: number,
    crown: fraction,
    variation: fraction,
    seed: {type: "integer"},
    outline: {...list({...list(number, 2), maxItems: 2}, 3), maxItems: 64},
    cleavage: flag,
    repeat: object({count, dx: number, dy: number}, ["count", "dx", "dy"]),
    fill: id,
    stroke: id,
    pattern: inkPattern,
    strokeWidth: {...number, minimum: 0},
    label: offsetLabel,
  },
  ["id", "kind", "width", "height", "x", "y"],
);
export const naturalSymbols = object(
  {type: {const: "naturalSymbols"}, ...layout, items: list(symbol, 1), annotations},
  [...base, "items"],
);
