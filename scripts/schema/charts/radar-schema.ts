import {numericAxis, tickLabels} from "./numeric-axis.js";
import {legend} from "./series-key.js";
import {
  annotations,
  base,
  layout,
  flag,
  id,
  number,
  offsetLabel,
  list,
  object,
  positive,
  fraction,
  position,
} from "../diagram-schema.js";
const zero = {...number, minimum: 0};
const dash = {...list(zero), maxItems: 16};
const index = {type: "integer", minimum: 0, maximum: 23};
const series = object(
  {
    name: id,
    values: {...list({type: ["number", "null"]}, 3), maxItems: 24},
    stroke: id,
    strokeWidth: zero,
    dash,
    fill: id,
    marker: {enum: ["circle", "square", "diamond", "triangle"]},
    radius: zero,
    markerFill: id,
    hideLegend: flag,
    showValues: flag,
    label: offsetLabel,
    edge: index,
    at: fraction,
  },
  ["name", "values"],
);
export const radarChart = object(
  {
    type: {const: "radarChart"},
    ...layout,
    radius: positive,
    aspect: positive,
    rotation: number,
    spokes: {...list(offsetLabel, 3), maxItems: 24},
    series: {...list(series, 1), maxItems: 64},
    axis: numericAxis,
    numberSpoke: index,
    numberSide: {enum: ["left", "right"]},
    repeatMaximum: flag,
    tickOffsets: {...tickLabels, additionalProperties: object({...position}, ["x", "y"])},
    ticks: {enum: ["all", "one", "none"]},
    grid: {enum: ["none", "polygon", "circle"]},
    gridDash: dash,
    gridWidth: zero,
    arrow: flag,
    extend: zero,
    headSize: positive,
    tickSize: positive,
    tickHalo: zero,
    legend,
    autoLegend: flag,
    annotations,
  },
  [...base, "radius", "spokes", "series", "axis"],
);
