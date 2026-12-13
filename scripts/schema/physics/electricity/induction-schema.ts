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
} from "../../diagram-schema.js";
const frameSides = ["top", "right", "bottom", "left"];
const site = {
  edge: {enum: [...frameSides, "inset", "stepTop", "stepBottom", "arc", "return", "start", "end", "center"]},
  at: fraction,
};
const height = {...number, minimum: 0};
const shape = {
  oneOf: [
    object(
      {
        kind: {const: "frame"},
        width: positive,
        height: positive,
        notch: object({top: fraction, bottom: fraction, depth: fraction}, ["top", "bottom", "depth"]),
        sensor: object({at: fraction, width: positive, height: positive, text: {type: "string"}, label: offsetLabel}, [
          "width",
          "height",
          "text",
        ]),
      },
      ["kind", "width", "height"],
    ),
    object(
      {kind: {const: "sector"}, radius: positive, sweep: {...positive, exclusiveMaximum: 360}, returnRadius: positive},
      ["kind", "radius", "sweep"],
    ),
    object({kind: {const: "ring"}, radius: positive}, ["kind", "radius"]),
  ],
};
const marker = object({...site, radius: height, label: offsetLabel}, ["edge"]);
const callout = object({...site, label: offsetLabel}, ["edge"]);
const squares = list(object({...site, size: positive, angle: number}, ["edge", "size"]));
const labels = {headSize: positive, strokeWidth: positive, label: offsetLabel};
const velocity = object({site: object(site, ["edge"]), angle: number, length: positive, gap: number, ...labels}, [
  "angle",
  "length",
]);
const rotation = object(
  {
    start: number,
    sweep: {...number, exclusiveMinimum: -360, exclusiveMaximum: 360, not: {const: 0}},
    radius: positive,
    ...labels,
  },
  ["start", "sweep", "radius"],
);
const dimensions = list(
  object({side: {enum: frameSides}, distance: number, curved: flag, extension: height, ...labels}, [
    "side",
    "distance",
  ]),
);
const pose = object(
  {id, ...position, angle: number, dash: list(positive, 1), marker, callout, squares, velocity, rotation, dimensions},
  ["id", "x", "y"],
);
export const inductionLoop = object(
  {
    type: {const: "inductionLoop"},
    ...layout,
    shape,
    positions: list(pose, 1),
    coreWidth: height,
    fill: id,
    annotations,
  },
  [...base, "shape", "positions"],
);
