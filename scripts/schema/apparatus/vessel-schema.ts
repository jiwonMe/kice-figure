import {
  annotations,
  base,
  count,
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
  text,
} from "../diagram-schema.js";

const chamber = object(
  {
    text,
    dx: number,
    dy: number,
    pour: flag,
    fontSize: positive,
    lineHeight: positive,
    columnWidth: positive,
    fill: id,
    solid: {enum: ["mound", "bar", "pellet", "disk"]},
    solidWidth: positive,
    solidHeight: positive,
    particles: count,
  },
  ["text"],
);
const divider = {
  ...object(
    {
      kind: {enum: ["piston", "surface", "wall"]},
      at: {type: "number", exclusiveMinimum: 0, exclusiveMaximum: 1},
      thickness: positive,
      fill: id,
      lock: {enum: ["start", "end"]},
      load: {enum: ["weight", "sand"]},
      label: object({text, dx: number, dy: number, along: fraction, fontSize: positive}, ["text", "dx", "dy"]),
    },
    ["kind", "at"],
  ),
  if: {properties: {kind: {enum: ["wall", "surface"]}}},
  then: {properties: {lock: false, load: false}},
};
const vessel = {
  ...object(
    {
      id,
      ...position,
      shape: {enum: ["round", "box", "tire"]},
      width: positive,
      height: positive,
      open: {enum: ["top", "left", "right"]},
      axis: {enum: ["x", "y"]},
      radius: positive,
      lip: positive,
      wall: positive,
      strokeWidth: positive,
      chambers: list(chamber, 1),
      dividers: list(divider),
      caption: text,
      captionGap: number,
      captionSize: positive,
    },
    ["id", "x", "y", "shape", "width", "chambers"],
  ),
  if: {properties: {shape: {const: "box"}}},
  then: {required: ["height"]},
  else: {
    properties: {
      height: false,
      open: false,
      radius: false,
      lip: false,
      axis: false,
      chambers: {type: "array", maxItems: 1},
      dividers: {type: "array", maxItems: 0},
    },
  },
};
const link = object(
  {
    from: id,
    to: id,
    kind: {enum: ["valve", "arrow", "bypass"]},
    axis: {enum: ["x", "y"]},
    fromAt: fraction,
    toAt: fraction,
    at: fraction,
    gap: {type: "number", minimum: 0},
    width: positive,
    strokeWidth: positive,
    label: text,
    below: text,
    fontSize: positive,
    flip: flag,
    open: flag,
    labelGap: positive,
    headSize: positive,
    headWidth: positive,
    notes: list(offsetLabel),
  },
  ["from", "to", "kind"],
);

const target = object(
  {
    vessel: id,
    divider: {type: "integer", minimum: 0},
    along: fraction,
    x: fraction,
    y: fraction,
  },
  ["vessel"],
);
const callout = object({...position, text, fontSize: positive, targets: list(target, 1)}, [
  "text",
  "x",
  "y",
  "targets",
]);

export const vesselSystem = object(
  {
    type: {const: "vesselSystem"},
    ...layout,
    lineHeight: positive,
    vessels: list(vessel, 1),
    links: list(link),
    callouts: list(callout),
    annotations,
  },
  [...base, "vessels"],
);
