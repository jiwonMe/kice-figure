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
} from "../diagram-schema.js";
import {contour} from "../drawing/curve-schema.js";

const dash = list(positive, 1),
  nonnegative = {...number, minimum: 0},
  signed = {...number, not: {const: 0}};
const arrow = object(
  {angle: number, sweep: {...signed, minimum: -360, maximum: 360}, gap: nonnegative, headSize: positive},
  ["angle", "sweep"],
);
const particle = object(
  {
    id,
    phase: number,
    rx: positive,
    ry: positive,
    dot: nonnegative,
    depth: number,
    label: offsetLabel,
    trackLabel: offsetLabel,
    arrow,
  },
  ["id", "phase", "rx"],
);
const station = object(
  {
    id,
    at: number,
    tree: object({height: positive, width: positive}, ["height"]),
    on: {enum: ["mean", "surface", "bed"]},
    label: offsetLabel,
    dot: nonnegative,
    depth: object({label: offsetLabel, headSize: positive, gap: nonnegative, dash}),
  },
  ["id", "at"],
);
const anchor = {
  oneOf: [
    object(position, ["x", "y"]),
    id,
    object({at: number, on: {enum: ["mean", "surface", "bed", "bottom", "crest", "trough"]}, dx: number, dy: number}, [
      "at",
      "on",
    ]),
  ],
};
const mean = object({dash, solidFrom: number, strokeWidth: positive});
const travel = object({...position, length: signed, headSize: positive, shade: flag, label: offsetLabel}, [
  "x",
  "y",
  "length",
]);
export const oceanWave = object(
  {
    type: {const: "oceanWave"},
    ...layout,
    width: positive,
    depth: positive,
    wavelength: positive,
    amplitude: positive,
    crest: number,
    drift: number,
    harmonic: {...number, minimum: -0.24, maximum: 0.125},
    stop: positive,
    profile: contour,
    bottom: contour,
    water: id,
    waterEnd: id,
    land: id,
    landEnd: id,
    frame: {enum: ["full", "sides"]},
    sky: positive,
    surfaceWidth: positive,
    mean,
    travel,
    particles: list(particle),
    stations: list(station),
    guides: list(measurementSchema(anchor).guide),
    annotations,
  },
  [...base, "width", "depth", "amplitude", "wavelength", "crest"],
);
