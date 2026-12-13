import {annotations, base, flag, id, layout, list, number, object, positive, text} from "../diagram-schema.js";
import {legendSymbols} from "../../../src/diagrams/key-geometry.js";

const entry = object(
  {
    id,
    symbol: {enum: Object.keys(legendSymbols)},
    text,
    size: positive,
    strokeWidth: positive,
    dash: list(positive, 1),
    fill: id,
    prefix: text,
    mathSize: positive,
    fontSize: positive,
  },
  ["id", "symbol", "text"],
);
export const symbolLegend = object(
  {
    ...layout,
    type: {const: "symbolLegend"},
    entries: list(entry, 1),
    leading: positive,
    spacing: {...number, minimum: 0},
    indent: positive,
    separator: text,
    separatorAt: number,
    horizontal: flag,
    annotations,
  },
  [...base, "entries"],
);
