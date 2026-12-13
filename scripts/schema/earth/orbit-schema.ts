import {
  measurementSchema,
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  number,
  object,
  position,
  positive,
  text,
} from "../diagram-schema.js";

const at = {
  oneOf: [
    object(position, ["x", "y"]),
    object({orbit: id, angle: {oneOf: [number, {enum: ["center", "focus-", "focus+"]}]}}, ["orbit", "angle"]),
  ],
};
const anchor = {oneOf: [id, at]};
const dash = list(positive, 1);
const label = {label: text, dx: number, dy: number, fontSize: positive};
const path = object(
  {
    id,
    cx: number,
    cy: number,
    rx: positive,
    ry: positive,
    rotation: number,
    strokeWidth: positive,
    dash,
    clockwise: flag,
    arrows: list(
      object(
        {
          angle: number,
          size: positive,
          offset: number,
          tail: {...positive, exclusiveMaximum: 360},
          strokeWidth: positive,
        },
        ["angle"],
      ),
    ),
  },
  ["id", "rx"],
);
const body = object(
  {
    id,
    at,
    ...label,
    kind: {enum: ["point", "disk", "sun", "globe", "planet", "cross", "hidden"]},
    fill: id,
    behindOrbits: flag,
    radius: positive,
    tilt: number,
    pole: {enum: ["north", "south"]},
    leader: flag,
    strokeWidth: positive,
  },
  ["id", "at"],
);
const {guide, angle} = measurementSchema(anchor);
const limit = {oneOf: [id, number]};
const sector = object({...label, orbit: id, origin: anchor, from: limit, to: limit, fill: id, strokeWidth: positive}, [
  "orbit",
  "from",
  "to",
]);
export const orbitSystem = object(
  {
    type: {const: "orbitSystem"},
    ...layout,
    orbits: list(path, 1),
    bodies: list(body),
    guides: list(guide),
    sectors: list(sector),
    angles: list(angle),
    annotations,
  },
  [...base, "orbits", "bodies"],
);
