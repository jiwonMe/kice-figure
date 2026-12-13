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
  positive,
} from "./diagram-schema.js";
const zero = {...number, minimum: 0};
export const inkPattern = object(
  {kind: {enum: ["hatch", "dots"]}, angle: number, spacing: positive, size: positive, phase: number, color: id},
  ["kind", "spacing"],
);
const label = object(
  {...offsetLabel.properties, at: fraction, depth: fraction, percent: {enum: ["inline", "below"]}, elbow: zero},
  ["text"],
);
const slice = object({value: positive, fill: id, pattern: inkPattern, label}, ["value"]);
const band = object({weight: positive, slices: list(slice, 1)}, ["slices"]);
const cycle = object({
  width: positive,
  headSize: positive,
  headWidth: positive,
  reverse: flag,
  fill: id,
  strokeWidth: positive,
});
const guide = object(
  {
    start: number,
    sweep: {...number, minimum: -360, maximum: 360},
    offset: number,
    strokeWidth: zero,
    dash: list(positive, 1),
    arrow: flag,
    headSize: positive,
    dot: positive,
    label: offsetLabel,
  },
  ["start", "sweep", "offset"],
);
export const radialDiagram = object(
  {
    type: {const: "radialDiagram"},
    ...layout,
    radius: positive,
    hole: {...zero, exclusiveMaximum: 1},
    start: number,
    sweep: {...positive, maximum: 360},
    bands: list(band, 1),
    cycle,
    guides: list(guide),
    center: offsetLabel,
    caption: offsetLabel,
    strokeWidth: zero,
    annotations,
  },
  [...base, "radius", "bands"],
);
