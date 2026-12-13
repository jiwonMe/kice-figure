import {numericAxis as axis} from "./numeric-axis.js";
import {
  annotations,
  base,
  layout,
  flag,
  id,
  inkPattern,
  number,
  offsetLabel,
  list,
  object,
  position,
  positive,
} from "../diagram-schema.js";
const zero = {...number, minimum: 0};
const index = {type: "integer", minimum: 1, maximum: 64};
const dash = {...list(zero), maxItems: 16};
const series = object(
  {
    name: id,
    kind: {enum: ["bar", "line", "point"]},
    axis: {enum: ["left", "right"]},
    values: list({type: ["number", "null"]}, 1),
    fill: id,
    stroke: id,
    strokeWidth: zero,
    pattern: inkPattern,
    marker: {enum: ["circle", "square", "diamond", "triangle"]},
    radius: zero,
    interpolation: {enum: ["linear", "smooth", "step"]},
    dash,
    showValues: flag,
    hideLegend: flag,
    label: offsetLabel,
  },
  ["name", "kind", "values"],
);
const legend = object(
  {
    ...position,
    fontSize: positive,
    frame: flag,
    padding: zero,
    gap: zero,
    columns: index,
    rowHeight: positive,
    swatchWidth: positive,
    swatchHeight: positive,
    width: positive,
    strokeWidth: zero,
  },
  ["x", "y"],
);
export const comboChart = {
  ...object(
    {
      type: {const: "comboChart"},
      ...layout,
      width: positive,
      height: positive,
      categories: list({type: "string"}, 1),
      series: list(series, 1),
      left: axis,
      right: axis,
      stacked: flag,
      barWidth: positive,
      barGap: zero,
      inset: zero,
      frame: {enum: ["box", "axes", "open"]},
      grid: {enum: ["left", "right"]},
      gridDash: dash,
      gridWidth: zero,
      categoryTicks: {enum: ["center", "between"]},
      categoryGap: number,
      categorySize: positive,
      categoryLeading: positive,
      tickSize: positive,
      categoryTitle: offsetLabel,
      title: offsetLabel,
      legend,
      annotations,
    },
    [...base, "width", "height", "left", "series", "categories"],
  ),
  description:
    "공통 범주를 따라 막대·선·점을 표시한다. 각 계열의 values 개수를 categories와 맞추고, 오른쪽 축에 놓는 계열에는 axis를 right로 지정하고 right.max를 제공한다. 결측은 null이다.",
};
