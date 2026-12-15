import {breakFields} from "./axis-break.js";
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
const value = object(
  {value: number, label: offsetLabel, labelSide: {enum: ["before", "after"]}, showValue: flag, ...style},
  ["value"],
);
const group = object({label: offsetLabel, at: fraction, values: list(value, 1)}, ["values"]);
const tick = object({at: number, label: offsetLabel, length: zero, side: {enum: ["both", "positive", "negative"]}}, [
  "at",
]);
const legend = object(
  {
    ...position,
    columns: {type: "integer", minimum: 1, maximum: 64},
    columnGap: zero,
    order: {...list(id, 1), uniqueItems: true, maxItems: 4096},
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
const cut = object({...breakFields, span: {enum: ["plot", "bars"]}}, ["low", "high", "at"]);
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
    mode: {enum: ["grouped", "stacked", "percent"]},
    series: list(series, 1),
    groups: list(group, 1),
    barWidth: positive,
    gap: zero,
    valueSize: positive,
    showValues: flag,
    frame: {enum: ["axes", "open", "box", "none", "value"]},
    arrow: flag,
    headSize: positive,
    divisions: {type: "integer", minimum: 0, maximum: 100},
    ticks: list(tick),
    tickLength: zero,
    categoryTickLength: zero,
    grid: flag,
    gridDash: {...list(zero), maxItems: 16},
    gridWidth: zero,
    gridStroke: id,
    title: offsetLabel,
    valueTitle: offsetLabel,
    groupTitle: offsetLabel,
    legend,
    cut,
    annotations,
  },
  [...base, "width", "height", "max", "series", "groups"],
);
