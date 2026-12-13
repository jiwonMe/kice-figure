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
  position,
  positive,
} from "../diagram-schema.js";
import {numericAxis, tickLabels} from "./numeric-axis.js";
const zero = {...number, minimum: 0};
const dash = {...list(zero, 1), maxItems: 16};
const axis = object(
  {
    ...numericAxis.properties,
    unit: offsetLabel,
    labelShifts: {...tickLabels, additionalProperties: object(position, ["x", "y"])},
    breakAt: number,
    breakSize: positive,
  },
  ["max"],
);
const point = object({...position, value: zero, label: offsetLabel, fill: id, stroke: id, strokeWidth: zero}, [
  "x",
  "y",
  "value",
]);
const legend = object(
  {
    ...position,
    values: {...list(positive, 1), uniqueItems: true, maxItems: 8},
    labels: numericAxis.properties.labels,
    title: offsetLabel,
    width: positive,
    height: positive,
    fontSize: positive,
    padding: zero,
    guideLength: zero,
    labelSpacing: positive,
    dash,
    lineWidth: zero,
    frame: flag,
    center: positive,
  },
  ["x", "y", "values"],
);
export const bubbleChart = {
  ...object(
    {
      type: {const: "bubbleChart"},
      ...layout,
      width: positive,
      height: positive,
      xAxis: axis,
      yAxis: axis,
      referenceValue: positive,
      referenceRadius: positive,
      points: {...list(point, 1), maxItems: 512},
      legend,
      title: offsetLabel,
      origin: offsetLabel,
      frame: flag,
      grid: flag,
      gridWidth: zero,
      gridDash: dash,
      fill: id,
      stroke: id,
      circleWidth: zero,
      tickSize: positive,
      annotations,
    },
    [...base, "width", "height", "xAxis", "yAxis", "referenceValue", "referenceRadius", "points"],
  ),
  description:
    "원 중심을 xAxis와 yAxis의 데이터 좌표에 놓고 points[].value에 비례하는 면적으로 그린다. referenceValue일 때 referenceRadius가 되며 legend.values도 같은 단위다.",
};
