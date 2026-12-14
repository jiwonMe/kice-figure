import {
  inkPattern,
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  number,
  object,
  positive,
  text,
} from "../diagram-schema.js";
import {routeStroke} from "../maps/route-stroke.js";
import {legendSymbols} from "../../../src/diagrams/key-geometry.js";

const entry = object(
  {
    id,
    symbol: {enum: Object.keys(legendSymbols)},
    ...routeStroke,
    text,
    firstBadge: text,
    letters: text,
    lastBadge: text,
    size: positive,
    height: positive,
    arrow: {enum: ["start", "end", "both"]},
    headSize: positive,
    headWidth: positive,
    pattern: inkPattern,
    strokeWidth: {...number, minimum: 0},
    stroke: id,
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
    title: text,
    frame: object({
      titleOnBorder: flag,
      paddingX: {...number, minimum: 0},
      paddingY: {...number, minimum: 0},
      fill: id,
      strokeWidth: {...number, minimum: 0},
    }),
    annotations,
  },
  [...base, "entries"],
);
