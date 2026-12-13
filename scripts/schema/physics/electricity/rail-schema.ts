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
  positive,
} from "../../diagram-schema.js";
const track = {
  oneOf: [
    object({kind: {const: "linear"}, length: positive}, ["kind", "length"]),
    object(
      {kind: {const: "radial"}, innerRadius: positive, start: number, sweep: {...positive, exclusiveMaximum: 360}},
      ["kind", "innerRadius", "sweep"],
    ),
  ],
};
const probe = object({at: fraction, radius: positive, label: offsetLabel}, ["at"]);
const step = object(
  {at: {...number, exclusiveMinimum: 0, exclusiveMaximum: 1}, gap: positive, square: positive, probe},
  ["at", "gap"],
);
const arrowStyle = {headSize: positive, strokeWidth: positive, label: offsetLabel};
const velocity = object({length: positive, reverse: flag, gap: {...number, minimum: 0}, ...arrowStyle}, ["length"]);
const angle = object({radius: positive, label: offsetLabel}, ["radius"]);
const turn = object(
  {
    start: number,
    sweep: {...number, exclusiveMinimum: -360, exclusiveMaximum: 360, not: {const: 0}},
    radius: positive,
    at: fraction,
    ...arrowStyle,
  },
  ["start", "sweep", "radius"],
);
const rod = object(
  {
    id,
    at: fraction,
    thickness: positive,
    overhang: {...number, minimum: 0},
    fill: id,
    strokeWidth: positive,
    label: offsetLabel,
    labelAt: fraction,
    probe,
    square: positive,
    upperOnly: flag,
    velocity,
    angle,
    turn,
  },
  ["id", "at"],
);
const resistor = object(
  {
    length: positive,
    at: fraction,
    offset: number,
    turns: count,
    amplitude: positive,
    strokeWidth: positive,
    label: offsetLabel,
  },
  ["length"],
);
const measures = list(object({at: fraction, ...arrowStyle}, ["at"]));
export const railCircuit = object(
  {
    type: {const: "railCircuit"},
    ...layout,
    track,
    gap: positive,
    step,
    rods: list(rod, 1),
    resistor,
    measures,
    annotations,
  },
  [...base, "track", "gap", "rods"],
);
