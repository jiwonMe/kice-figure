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
  inkPattern,
  fraction,
} from "../diagram-schema.js";
const zero = {...number, minimum: 0};
const style = {fill: id, stroke: id, strokeWidth: zero, pattern: inkPattern};
const series = object({id, label: offsetLabel, ...style}, ["id"]);
const value = object({value: number, label: offsetLabel, showValue: flag, ...style}, ["value"]);
const group = object({label: offsetLabel, at: fraction, values: list(value, 1)}, ["values"]);
const tick = object({at: number, label: offsetLabel, length: zero, side: {enum: ["both", "positive", "negative"]}}, [
  "at",
]);
const legend = object(
  {
    ...position,
    swatchWidth: positive,
    swatchHeight: positive,
    rowHeight: positive,
    gap: zero,
    padding: zero,
    paddingX: zero,
    width: positive,
    corner: zero,
    frame: flag,
    reverse: flag,
    strokeWidth: zero,
  },
  ["x", "y"],
);
const cut = object(
  {
    low: number,
    high: number,
    at: {...positive, exclusiveMaximum: 1},
    span: {enum: ["plot", "bars"]},
    gap: positive,
    wavelength: positive,
    amplitude: zero,
    strokeWidth: positive,
  },
  ["low", "high", "at"],
);
export const columnChart = object(
  {
    type: {const: "columnChart"},
    ...layout,
    width: positive,
    height: positive,
    min: number,
    max: number,
    baseline: number,
    horizontal: flag,
    mode: {enum: ["grouped", "stacked"]},
    series: list(series, 1),
    groups: list(group, 1),
    barWidth: positive,
    gap: zero,
    valueSize: positive,
    showValues: flag,
    frame: {enum: ["axes", "box", "none"]},
    arrow: flag,
    headSize: positive,
    divisions: {type: "integer", minimum: 0, maximum: 100},
    ticks: list(tick),
    tickLength: zero,
    grid: flag,
    valueTitle: offsetLabel,
    groupTitle: offsetLabel,
    legend,
    cut,
    annotations,
  },
  [...base, "width", "height", "max", "series", "groups"],
);
