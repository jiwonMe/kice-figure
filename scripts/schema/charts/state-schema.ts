import {
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  measurementSchema,
  number,
  object,
  offsetLabel,
  position,
  positive,
  fraction,
} from "../diagram-schema.js";
const xy = object(position, ["x", "y"]),
  dash = list(positive, 1);
export const directedCurve = object(
  {
    id,
    from: id,
    to: id,
    out: xy,
    in: xy,
    at: fraction,
    arrow: flag,
    headSize: positive,
    strokeWidth: positive,
    dash,
    label: offsetLabel,
    labelAt: fraction,
  },
  ["id", "from", "to"],
);
const axis = object(
  {
    length: positive,
    title: offsetLabel,
    breakAt: positive,
    breakSize: positive,
    headSize: positive,
    strokeWidth: positive,
  },
  ["length"],
);
const projection = object({label: offsetLabel, dash, strokeWidth: positive});
const coord = {oneOf: [number, id]},
  dot = {...number, minimum: 0};
const point = object({id, x: coord, y: coord, dot, label: offsetLabel, xGuide: projection, yGuide: projection}, [
  "id",
  "x",
  "y",
]);
const {guide} = measurementSchema({oneOf: [xy, id, object({state: id, axis: {enum: ["x", "y"]}}, ["state", "axis"])]});
export const statePath = object(
  {
    type: {const: "statePath"},
    ...layout,
    xAxis: axis,
    yAxis: axis,
    xUnit: positive,
    yUnit: positive,
    origin: offsetLabel,
    dot,
    points: list(point, 1),
    paths: list(directedCurve),
    guides: list(guide),
    annotations,
  },
  [...base, "xAxis", "yAxis", "points", "paths"],
);
