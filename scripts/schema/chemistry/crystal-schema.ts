import {
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
const vector = object(position, ["x", "y"]);
const coord = {...list(number, 3), maxItems: 3};
const dash = list(positive, 1),
  zero = {...number, minimum: 0};
export const tone = {enum: ["light", "silver", "dark", "charcoal", "black", "white", "gray"]};
const site = object(
  {
    at: {oneOf: [{enum: ["corners", "edges", "faces", "body", "fcc", "bcc", "octahedral"]}, list(coord, 1)]},
    radius: positive,
    tone,
    strokeWidth: zero,
    molecule: {enum: ["linear", "pair"]},
    outerRadius: positive,
    outerTone: tone,
    planar: flag,
    vector,
    vectors: list({oneOf: [vector, {type: "null"}]}),
  },
  ["at", "radius"],
);
const disks = object(
  {
    at: {enum: ["corners", "cornersAndCenter", "midpoints", "cornersAndMidpoints", "cornersAndHorizontal"]},
    centerRadius: {...positive, maximum: 0.5},
    radius: {...positive, maximum: 0.5},
    fill: id,
  },
  ["at", "radius"],
);
const section = object({points: list(coord, 2), fill: id, strokeWidth: zero, dash, disks}, ["points"]);
const dimension = object(
  {
    from: coord,
    to: coord,
    offset: number,
    extension: zero,
    gap: zero,
    strokeWidth: positive,
    headSize: positive,
    label: offsetLabel,
  },
  ["from", "to", "offset"],
);
const tag = object({...offsetLabel.properties, at: coord}, ["at", "text"]);
export const crystalCell = object(
  {
    type: {const: "crystalCell"},
    ...layout,
    a: vector,
    b: vector,
    c: vector,
    frame: {enum: ["cell", "face", "none"]},
    hidden: {enum: ["dashed", "solid", "omit"]},
    hiddenWidth: positive,
    dash,
    grid: flag,
    sites: list(site),
    sections: list(section),
    dimensions: list(dimension),
    labels: list(tag),
    annotations,
  },
  [...base, "a", "b", "c"],
);
