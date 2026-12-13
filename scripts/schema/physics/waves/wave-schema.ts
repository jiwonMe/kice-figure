import {
  annotations,
  base,
  count,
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
} from "../../diagram-schema.js";

const xy = object(position, ["x", "y"]);
const dash = list(positive, 1),
  nonnegative = {...number, minimum: 0};
const medium = object({id, fill: id, polygon: list(xy, 3), strokeWidth: nonnegative, label: offsetLabel}, [
  "id",
  "polygon",
]);
const generator = object({distance: number, length: positive, thickness: positive, fill: id, mounts: flag}, [
  "distance",
  "length",
  "thickness",
]);
const boundary = object({at: number, angle: number, fill: id}, ["at", "angle"]);
const refraction = object({normal: number, fill: id, boundaries: list(boundary, 1)}, ["normal", "boundaries"]);
const source = object(
  {
    id,
    ...position,
    kind: {enum: ["circular", "plane"]},
    wavelength: positive,
    count,
    phase: number,
    first: {enum: ["crest", "trough"]},
    alternate: flag,
    angle: number,
    span: positive,
    medium: id,
    strokeWidth: positive,
    troughWidth: positive,
    dash,
    dot: positive,
    label: offsetLabel,
    generator,
    refraction,
  },
  ["id", "x", "y", "kind", "wavelength", "count"],
);
const index = {source: id, layer: {type: "integer", minimum: 0}, front: {type: "integer", minimum: 0, maximum: 255}};
const meet = object({...index, side: {enum: [1, -1]}}, ["source", "front"]);
const crossing = object(
  {
    edge: {type: "integer", minimum: 0},
    step: number,
    axis: {enum: ["incident", "transmitted", "normal"]},
    along: number,
    across: number,
  },
  ["edge"],
);
const site = {
  oneOf: [
    xy,
    object({...index, angle: number, along: number, meet}, ["source", "front"]),
    object({...index, crossing}, ["source", "front", "crossing"]),
  ],
};
const point = object({id, at: site, label: offsetLabel, dot: nonnegative}, ["id", "at"]);
const {guide, angle} = measurementSchema({oneOf: [id, site]});
const grid = object(
  {
    extend: flag,
    columns: count,
    rows: count,
    strokeWidth: positive,
    dash,
    ...position,
    width: positive,
    height: positive,
  },
  ["columns", "rows"],
);
const legend = object({...position, vertical: flag, length: positive, gap: number, fontSize: positive}, ["x", "y"]);
export const wavefronts = object(
  {
    type: {const: "wavefronts"},
    ...layout,
    width: positive,
    height: positive,
    dash,
    grid,
    legend,
    media: list(medium),
    sources: list(source),
    points: list(point),
    guides: list(guide),
    angles: list(angle),
    annotations,
  },
  [...base, "width", "height", "sources"],
);
