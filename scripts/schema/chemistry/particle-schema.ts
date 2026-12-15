import {
  annotations,
  base,
  id,
  layout,
  list,
  number,
  object,
  positive,
  position,
  offsetLabel,
  flag,
  measurementSchema,
} from "../diagram-schema.js";

const zero = {...number, minimum: 0};
const species = object(
  {
    id,
    shape: {enum: ["circle", "square", "triangle", "positive", "negative", "star", "point"]},
    radius: positive,
    fill: id,
    highlight: id,
    stroke: id,
    strokeWidth: zero,
    signWidth: positive,
    centerDot: positive,
    orbit: object({radius: positive, dot: positive, strokeWidth: positive}, ["radius", "dot"]),
  },
  ["id", "radius"],
);
const frame = object(
  {
    id,
    ...position,
    shape: {enum: ["box", "ellipse"]},
    clip: flag,
    width: positive,
    height: positive,
    skew: number,
    fill: id,
    strokeWidth: zero,
    dash: list(positive, 1),
    label: offsetLabel,
    caption: offsetLabel,
  },
  ["id", "x", "y", "width", "height"],
);
const item = object(
  {
    id,
    ...position,
    species: id,
    frame: id,
    cluster: id,
    radius: positive,
    angle: number,
    label: offsetLabel,
    trail: object({length: positive, gap: zero, strokeWidth: positive, soft: flag}, ["length"]),
  },
  ["id", "x", "y", "species"],
);
const guide = measurementSchema({oneOf: [id, object({...position, frame: id}, ["x", "y"])]}).guide;
const track = object(
  {
    ...guide.properties,
    surface: flag,
    foreground: flag,
    dots: object(
      {radius: positive, spacing: positive, count: {type: "integer", minimum: 1, maximum: 128}, tag: offsetLabel},
      ["radius"],
    ),
    startGap: zero,
    endGap: zero,
    wave: object({cycles: {type: "integer", minimum: 1, maximum: 128}, amplitude: positive}, ["cycles", "amplitude"]),
  },
  ["from", "to"],
);
export const particleScene = object(
  {
    type: {const: "particleScene"},
    ...layout,
    frames: list(frame),
    species: list(species, 1),
    particles: list(item),
    guides: list(track),
    annotations,
  },
  [...base, "species", "particles"],
);
