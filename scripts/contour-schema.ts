import {
  annotations,
  inkPattern,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  positive,
} from "./diagram-schema.js";
import {contour} from "./curve-schema.js";
const shape = object(
  {
    id,
    title: id,
    group: id,
    knots: contour,
    closed: flag,
    stroke: id,
    strokeWidth: {...number, minimum: 0},
    dash: list(positive, 1),
    fill: id,
    endFill: id,
    colorStops: list(object({offset: fraction, color: id}, ["offset", "color"]), 1),
    pattern: inkPattern,
    radialStart: fraction,
    followContour: flag,
    angle: number,
    opacity: fraction,
    label: offsetLabel,
  },
  ["id", "knots"],
);
export const contourDrawing = object(
  {
    type: {const: "contourDrawing"},
    ...layout,
    shapes: list(shape, 1),
    annotations,
  },
  [...base, "shapes"],
);
