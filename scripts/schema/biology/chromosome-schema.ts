import {
  annotations,
  base,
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
const nonnegative = {...number, minimum: 0};
const band = object({at: fraction, width: positive, fill: id, label: offsetLabel}, ["at"]);
const arm = object({...position, bend: number, width: positive, band}, ["x", "y"]);
const locus = object(
  {at: {...number, minimum: -1, maximum: 1}, left: offsetLabel, right: offsetLabel, width: positive, tipFill: id},
  ["at"],
);
const tangent = object(position, ["x", "y"]);
const strand = object({out: tangent, in: tangent});
const shared = {
  ...position,
  id,
  width: positive,
  angle: number,
  fill: id,
  strokeWidth: positive,
  strands: object({left: strand, right: strand}),
  centerRadius: nonnegative,
  centerFill: id,
  label: offsetLabel,
  fibers: {enum: ["left", "right", "both"]},
};
const required = ["id", "kind", "x", "y", "width"];
const chromosome = {
  oneOf: [
    object(
      {
        ...shared,
        kind: {const: "arms"},
        arms: {...list(arm, 1), maxItems: 4},
        neck: {...fraction, exclusiveMinimum: 0},
      },
      [...required, "arms"],
    ),
    object(
      {...shared, kind: {const: "pair"}, upper: positive, lower: positive, separation: nonnegative, loci: list(locus)},
      [...required, "upper", "lower", "separation"],
    ),
  ],
};
const cell = object({tension: fraction, rx: positive, ry: positive, angle: number, fill: id, strokeWidth: positive}, [
  "rx",
]);
const pole = object({...position, size: positive, style: {enum: ["centrioles", "rays", "none"]}}, ["x", "y"]);
const spindle = object({left: pole, right: pole, curvature: number, strokeWidth: positive, stroke: id}, [
  "left",
  "right",
]);
export const chromosomeSet = object(
  {
    type: {const: "chromosomeSet"},
    ...layout,
    cell,
    spindle,
    chromosomes: list(chromosome, 1),
    label: offsetLabel,
    annotations,
  },
  [...base, "chromosomes"],
);
