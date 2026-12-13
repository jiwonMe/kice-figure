import {
  annotations,
  base,
  count,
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
const nonnegative = {...number, minimum: 0};
const link = object(
  {
    flask: id,
    offset: number,
    bend: nonnegative,
    valve: {enum: ["clamp", "tap", "branch"]},
    at: fraction,
    closed: flag,
    label: offsetLabel,
  },
  ["flask"],
);
const arm = object(
  {
    height: positive,
    level: nonnegative,
    end: {enum: ["open", "flat", "cap", "rim"]},
    surface: {enum: ["flat", "ellipse", "white"]},
    ticks: count,
    tickStep: positive,
    link,
    label: offsetLabel,
  },
  ["height", "level"],
);
const tube = object(
  {
    id,
    ...position,
    span: positive,
    bore: positive,
    drop: positive,
    left: arm,
    right: arm,
    fill: id,
    shaded: flag,
    membrane: positive,
    coupled: flag,
    label: offsetLabel,
    strokeWidth: positive,
  },
  ["id", "x", "y", "span", "bore", "left", "right"],
);
const funnel = object({height: positive, width: positive, label: offsetLabel, closed: flag}, ["height", "width"]);
const flask = object(
  {
    id,
    ...position,
    kind: {enum: ["bulb", "round", "cone"]},
    width: positive,
    height: positive,
    neck: positive,
    neckWidth: positive,
    fill: id,
    level: fraction,
    shade: flag,
    gas: offsetLabel,
    liquid: offsetLabel,
    funnel,
    particles: count,
    strokeWidth: positive,
  },
  ["id", "x", "y", "kind", "width"],
);
const bridge = object({id, from: id, to: id, width: positive, at: fraction, closed: flag, label: offsetLabel}, [
  "id",
  "from",
  "to",
  "width",
]);
const anchor = {
  oneOf: [
    id,
    object(position, ["x", "y"]),
    object(
      {
        tube: id,
        at: {enum: ["left", "right", "leftEnd", "rightEnd", "leftBend", "rightBend", "bottom", "middle"]},
        dx: number,
        dy: number,
      },
      ["tube", "at"],
    ),
  ],
};
export const manometer = object(
  {
    type: {const: "manometer"},
    ...layout,
    tubes: list(tube, 1),
    flasks: list(flask),
    bridges: list(bridge),
    guides: list(measurementSchema(anchor).guide),
    annotations,
  },
  [...base, "tubes"],
);
