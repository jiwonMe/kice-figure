import {legend} from "./series-key.js";
import {breakFields, intervalFields} from "./axis-break.js";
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
  positive,
} from "../diagram-schema.js";
const zero = {...number, minimum: 0};
const dash = {...list(zero), maxItems: 16};
const categoryAxis = object(
  {
    spacing: {enum: ["even", "numeric"]},
    every: {type: "integer", minimum: 1},
    onZero: {...flag, description: "0 기준선에 범주 이름과 눈금 배치. 기준선이 없으면 아래쪽에 배치한다."},
    grid: {enum: ["center", "between"]},
    gridDash: dash,
    gridWidth: zero,
    groups: object(
      {
        span: {type: "integer", minimum: 1},
        spread: {...positive, maximum: 1},
        labels: list({type: "string"}),
        gap: zero,
        fontSize: positive,
        divider: flag,
      },
      ["span", "labels"],
    ),
  },
  [],
);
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
    alignBar: {
      type: "integer",
      minimum: 0,
      description: "막대와 같은 가로 위치에 놓을 때 대상 막대 계열의 번호(0부터).",
    },
    label: offsetLabel,
    labelAt: {
      ...zero,
      description: "이름표가 가리킬 범주 번호(0부터). 선에서는 두 범주 사이의 소수도 가능. 기본은 마지막 값.",
    },
  },
  ["name", "kind", "values"],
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
      cut: object({...breakFields, right: object(intervalFields, ["low", "high"])}, ["low", "high", "at"]),
      stacked: flag,
      barWidth: positive,
      barGap: zero,
      inset: zero,
      frame: {enum: ["box", "axes", "open"]},
      grid: {enum: ["left", "right"]},
      zeroDash: dash,
      zeroLine: {
        enum: ["left", "right", "center"],
        description: "0 기준선. center는 생략선 없는 좌우 축에서 음수와 양수를 대칭 배치한다.",
      },
      gridMinor: flag,
      gridEvery: {type: "integer", minimum: 1},
      gridDash: dash,
      gridWidth: zero,
      categoryTicks: {enum: ["center", "between"]},
      categoryAxis,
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
    "공통 범주를 따라 막대·선·점을 표시한다. 각 계열의 values 개수를 categories와 맞추고, 오른쪽 축에 놓는 계열에는 axis를 right로 지정하고 right.max를 제공한다. 결측은 null이다. 연도는 categories에 숫자 문자열로 넣고 categoryAxis.spacing을 numeric으로 정하면 연도차에 비례한다. categoryAxis.every는 표시할 간격, grid는 center 또는 between이다. 음수와 양수가 함께 있을 때 zeroLine을 left, right 또는 center로 정하고 categoryAxis.onZero를 true로 설정하면 0선에 범주 이름과 눈금을 놓는다. 여러 범주를 묶을 때 categoryAxis.groups에 span과 labels를 넣는다. 축 생략선 cut의 low,high는 왼쪽 축에서 비는 구간이고 at은 아래부터의 비율(0~1 사이), cut.right는 오른쪽 축의 low,high다. 값을 가릴 수 없다.",
};
