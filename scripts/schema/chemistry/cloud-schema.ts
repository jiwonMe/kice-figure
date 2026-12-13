import {
  annotations,
  base,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
const sample = {type: "array", items: [number, number, positive], minItems: 2, maxItems: 3};
const layer = object(
  {
    ...position,
    rx: positive,
    ry: positive,
    angle: number,
    profile: {enum: ["normal", "central", "uniform", "pair", "ring"]},
    spread: {...positive, maximum: 1},
    count: {type: "integer", minimum: 1, maximum: 20000},
    seed: {type: "integer"},
    dot: positive,
    fill: id,
    label: offsetLabel,
    samples: {...list(sample, 1), maxItems: 20000},
  },
  ["x", "y", "rx", "ry"],
);
const axis = object(
  {
    angle: number,
    length: positive,
    back: {...number, minimum: 0},
    headSize: positive,
    strokeWidth: positive,
    label: offsetLabel,
  },
  ["angle", "length"],
);
export const pointCloud = object(
  {
    type: {const: "pointCloud"},
    ...layout,
    layers: list(layer, 1),
    axes: list(axis),
    caption: offsetLabel,
    dot: positive,
    annotations,
  },
  [...base, "layers"],
);
