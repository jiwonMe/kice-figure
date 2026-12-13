import {
  annotations,
  base,
  fraction,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
const sample = {
  type: "array",
  minItems: 2,
  maxItems: 5,
  items: [number, {...number, minimum: 0}, fraction, number, number],
};
const row = {...list({anyOf: [sample, {type: "null"}]}, 1), maxItems: 256};
const reference = object({...position, speed: positive, label: offsetLabel}, ["x", "y", "speed"]);
export const windField = object(
  {
    type: {const: "windField"},
    ...layout,
    mode: {enum: ["arrow", "barb"]},
    samples: {...list(row, 1), maxItems: 256},
    pitchX: positive,
    pitchY: positive,
    scale: positive,
    anchor: fraction,
    headSize: positive,
    headWidth: positive,
    barbUnit: positive,
    divisions: {type: "integer", minimum: 2, maximum: 10},
    staff: positive,
    feather: positive,
    featherPitch: positive,
    featherAngle: number,
    radius: positive,
    reference,
    annotations,
  },
  [...base, "pitchX", "pitchY", "samples"],
);
