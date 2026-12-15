import {legend} from "./series-key.js";
import {
  annotations,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  measurementSchema,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
import {maxBreakWaves} from "../../../src/charts/signal-break.js";
import {grid} from "../physics/electricity/field-schema.js";
const point = object(position, ["x", "y"]);
const zero = {...number, minimum: 0},
  dash = list(positive, 1);
const tick = object(
  {
    at: number,
    link: id,
    reading: object(
      {
        series: id,
        nearest: flag,
        project: flag,
        labels: list(offsetLabel, 1),
        markers: list(offsetLabel, 1),
        dot: zero,
        strokeWidth: positive,
        dash,
      },
      [],
    ),
    label: offsetLabel,
    length: zero,
    side: {enum: ["both", "positive", "negative"]},
  },
  ["at"],
);
const axisStyle = {
  min: number,
  max: number,
  title: offsetLabel,
  ticks: list(tick),
  tickLength: zero,
  tickWidth: positive,
  breakAt: number,
  breakSize: positive,
  breakStyle: {enum: ["wave", "slashes", "across"]},
  breakWaves: {type: "integer", minimum: 1, maximum: maxBreakWaves},
  breakSpan: {...number, minimum: 5, maximum: 100},
  farSide: flag,
  headSize: positive,
  strokeWidth: zero,
  arrow: flag,
  hidden: flag,
  reverse: flag,
};
const axis = object(
  {
    ...axisStyle,
    unit: positive,
    mirrorTicks: flag,
    crossAt: {
      description:
        "Open plots only. Position this axis on the other scale at a number or follow its minimum or maximum. Defaults to zero.",
      anyOf: [number, {enum: ["min", "max"]}],
    },
  },
  ["max", "unit"],
);
const aux = object({...axisStyle, id, axis: {enum: ["x", "y"]}, offset: number}, ["id", "axis", "max"]);
const projection = object({to: number, label: offsetLabel, strokeWidth: positive, dash, fromAxis: flag});
const highlight = object(
  {
    rx: positive,
    ry: positive,
    dx: number,
    dy: number,
    angle: number,
    stroke: id,
    strokeWidth: positive,
    dash,
    arrow: flag,
  },
  ["rx", "ry"],
);
const pointStyle = {dot: zero, dotFill: id, highlight, label: offsetLabel, xGuide: projection, yGuide: projection};
const probe = object({at: fraction, ...pointStyle}, ["at"]);
const knot = object(
  {
    ...position,
    ...pointStyle,
    linkX: id,
    linkY: id,
    in: point,
    out: point,
    smooth: flag,
    breakBefore: flag,
    breakDash: dash,
    breakWidth: positive,
  },
  ["x", "y"],
);
const style = {
  id,
  name: {type: "string"},
  hideLegend: flag,
  label: offsetLabel,
  labelAt: fraction,
  dash,
  strokeWidth: positive,
  stroke: id,
  fill: id,
  baseline: number,
  fillSide: {enum: ["above", "below"]},
};
const join = {enum: ["axis", "jump", "solid", "gap"]};
const step = object(
  {
    end: number,
    value: number,
    startValue: number,
    join,
    dashed: flag,
    project: flag,
    label: offsetLabel,
    tick: offsetLabel,
  },
  ["end", "value"],
);
const sampleStyle = {
  xScale: id,
  yScale: id,
  dot: zero,
  marker: {enum: ["circle", "square", "triangle", "diamond"]},
  markerWidth: zero,
  markerFill: id,
  markerStroke: id,
};
const series = {
  oneOf: [
    object(
      {
        ...style,
        kind: {const: "steps"},
        start: number,
        intervals: list(step, 1),
        join,
        projectStart: flag,
        guideWidth: positive,
        guideDash: dash,
      },
      ["kind", "id", "start", "intervals"],
    ),
    object(
      {
        ...style,
        kind: {const: "curve"},
        ...sampleStyle,
        markersOnly: {const: true},
        knots: {...list(knot, 1), maxItems: 1},
      },
      ["kind", "id", "markersOnly", "knots"],
    ),
    object({...style, kind: {const: "curve"}, ...sampleStyle, markersOnly: flag, knots: list(knot, 2)}, [
      "kind",
      "id",
      "knots",
    ]),
    object(
      {
        ...style,
        kind: {const: "wave"},
        waveform: {enum: ["cosine", "rectified", "pulse"]},
        probes: list(probe),
        taper: flag,
        start: number,
        end: number,
        crest: number,
        amplitude: zero,
        period: positive,
        offset: number,
        decay: number,
      },
      ["kind", "id", "start", "end", "crest", "period", "amplitude"],
    ),
  ],
};
const band = object(
  {axis: {enum: ["x", "y"]}, start: number, end: number, lo: number, hi: number, fill: id, label: offsetLabel},
  ["axis", "start", "end"],
);
const {guide} = measurementSchema(point);
const inset = object(
  {
    ...position,
    width: positive,
    height: positive,
    xMin: number,
    xMax: number,
    yMin: number,
    yMax: number,
    connector: {enum: ["arrow", "line", "none"]},
    bend: number,
    strokeWidth: positive,
    hideSource: flag,
    hideAxes: flag,
  },
  ["x", "y", "width", "height", "xMin", "xMax", "yMin", "yMax"],
);
export const signalPlot = object(
  {
    type: {const: "signalPlot"},
    ...layout,
    xAxis: axis,
    yAxis: axis,
    aux: list(aux),
    series: list(series),
    legend,
    dataView: {enum: ["monthlyRain", "reactionPath", "phaseBoundary", "elevationProfile"]},
    transect: object(
      {from: id, to: id, series: id, hidden: flag, stroke: id, strokeWidth: positive, dash, solid: flag},
      ["from", "to"],
    ),
    origin: offsetLabel,
    frame: flag,
    grid,
    bands: list(band),
    insets: {...list(inset), maxItems: 8},
    guides: list(guide),
    annotations,
  },
  [...base, "xAxis", "yAxis", "series"],
);
