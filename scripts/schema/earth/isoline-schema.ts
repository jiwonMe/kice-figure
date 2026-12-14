import {
  annotations,
  base,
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
import {contour} from "../drawing/curve-schema.js";
const nonnegative = {...number, minimum: 0};
const text = {type: "string"};
const line = object(
  {
    id,
    value: text,
    labels: list(fraction),
    gridLevel: number,
    follow: flag,
    angle: number,
    dx: number,
    dy: number,
    fontSize: positive,
    knots: contour,
    closed: flag,
    smooth: flag,
    strokeWidth: positive,
    stroke: id,
    fill: id,
    dash: list(positive, 1),
    hachures: object({length: positive, spacing: positive, reverse: flag, strokeWidth: positive}, [
      "length",
      "spacing",
    ]),
  },
  ["id", "knots"],
);
const area = object(
  {
    id,
    ...position,
    rx: positive,
    ry: positive,
    angle: number,
    strokeWidth: positive,
    haloWidth: nonnegative,
    solid: flag,
    dash: list(positive, 1),
    port: number,
    share: id,
    label: object(
      {
        text,
        dx: number,
        dy: number,
        fontSize: positive,
        haloWidth: nonnegative,
        leader: flag,
        strokeWidth: positive,
        joint: object({dx: number, dy: number}, ["dx", "dy"]),
      },
      ["text"],
    ),
  },
  ["id", "x", "y", "rx", "ry"],
);
const station = object(
  {
    id,
    position: {oneOf: [object(position, ["x", "y"]), object({line: id, at: fraction}, ["line", "at"])]},
    radius: nonnegative,
    label: offsetLabel,
  },
  ["id", "position"],
);
const north = object(
  {
    ...position,
    width: positive,
    boxed: flag,
    paddingX: nonnegative,
    height: positive,
    angle: number,
    strokeWidth: positive,
  },
  ["x", "y", "height"],
);
const scaleBar = object(
  {
    ...position,
    width: positive,
    text,
    boxed: flag,
    style: {enum: ["bar", "split"]},
    below: flag,
    hideZero: flag,
    alignValue: flag,
    fontSize: positive,
    strokeWidth: positive,
  },
  ["x", "y", "width", "text"],
);
export const isolineMap = object(
  {
    type: {const: "isolineMap"},
    ...layout,
    width: positive,
    height: positive,
    frameWidth: nonnegative,
    interval: number,
    follow: flag,
    gap: nonnegative,
    grid: object(
      {
        values: list(list(number, 2), 2),
        step: positive,
        start: number,
        majorEvery: {type: "integer", minimum: 1},
        smooth: flag,
        hollows: flag,
        unit: text,
        labels: {enum: ["auto", "major", "none"]},
      },
      ["values", "step"],
    ),
    lines: list(line),
    stations: list(station),
    areas: list(area),
    north,
    scaleBar,
    annotations,
  },
  [...base, "width", "height", "lines"],
);
