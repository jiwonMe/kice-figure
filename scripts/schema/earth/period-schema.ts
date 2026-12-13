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
const style = {fill: id, pattern: inkPattern};
const period = object({...style, end: number, label: offsetLabel, upright: flag, labelAcross: fraction});
const row = object(
  {
    thickness: positive,
    title: offsetLabel,
    titleSpan: count,
    titleFill: id,
    dimensions: flag,
    headSize: positive,
    periods: list(period, 1),
  },
  ["thickness", "periods"],
);
const tick = object({at: number, length: {...number, minimum: 0}, label: offsetLabel}, ["at"]);
const key = object({...style, ...position, width: positive, height: positive, label: offsetLabel}, [
  "width",
  "height",
  "x",
  "y",
]);
export const periodChart = object(
  {
    type: {const: "periodChart"},
    ...layout,
    vertical: flag,
    length: positive,
    min: number,
    max: number,
    heading: {...number, minimum: 0},
    rows: list(row, 1),
    ticks: list(tick),
    key,
    title: offsetLabel,
    annotations,
  },
  [...base, "length", "max", "rows"],
);
