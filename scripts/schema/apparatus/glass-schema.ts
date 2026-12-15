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
  position,
  positive,
} from "../diagram-schema.js";

import {naturalSymbols} from "../earth/natural-schema.js";
import {particleScene} from "../chemistry/particle-schema.js";
const contents = object(
  {anchor: {enum: ["center", "bed", "surface", "base"]}, mark: {oneOf: [naturalSymbols, particleScene]}},
  ["anchor", "mark"],
);
const zero = {...number, minimum: 0};
const bed = object(
  {
    level: fraction,
    texture: {enum: ["grains", "pores", "sand", "solid"]},
    size: positive,
    seed: {type: "integer"},
    fill: id,
    surfaceFill: id,
    label: offsetLabel,
  },
  ["level"],
);
const addition = object({lift: positive, width: positive, fill: id, label: offsetLabel}, ["lift", "width"]);
const stand = object(
  {
    offset: number,
    at: fraction,
    diameter: positive,
    baseWidth: positive,
    baseDepth: positive,
    baseOffset: number,
    baseGap: number,
  },
  ["offset"],
);
const burette = object(
  {
    height: positive,
    lift: number,
    width: positive,
    offset: number,
    tip: positive,
    valveWidth: positive,
    level: fraction,
    divisions: count,
    side: {enum: ["left", "right"]},
    drops: {type: "integer", minimum: 0, maximum: 32},
    closed: flag,
    fill: id,
    label: offsetLabel,
    valveLabel: offsetLabel,
    solution: offsetLabel,
    stand,
  },
  ["height", "lift", "width"],
);
const measure = object(
  {
    part: {enum: ["liquid", "bed"]},
    offset: number,
    label: offsetLabel,
    extension: zero,
    headSize: positive,
    strokeWidth: positive,
  },
  ["part", "offset"],
);
const slot = {...number, minimum: -0.8, maximum: 0.8};
const reach = {...number, minimum: 0.15, maximum: 0.99};
const stem = {...number, minimum: 0.12, maximum: 1.5};
const thermal = object({
  probe: flag,
  stirrer: flag,
  probeOffset: slot,
  stirrerOffset: slot,
  probeDepth: reach,
  stirrerDepth: reach,
  probeLift: stem,
  stirrerLift: stem,
  column: fraction,
  probeLabel: offsetLabel,
  stirrerLabel: offsetLabel,
  cupLabel: offsetLabel,
});
const vessel = object(
  {
    id,
    ...position,
    kind: {enum: ["cylinder", "beaker", "dish", "tube", "bulb", "cone", "calorimeter"]},
    width: positive,
    height: positive,
    depth: positive,
    wall: zero,
    strokeWidth: positive,
    spout: {enum: ["left", "right", "none"]},
    neck: positive,
    neckWidth: positive,
    stopper: {enum: ["glass", "rubber", "open"]},
    level: fraction,
    fill: id,
    baseFill: id,
    shade: {enum: ["light", "dark", "none"]},
    bed,
    addition,
    burette,
    thermal,
    measure,
    contents,
    gas: offsetLabel,
    liquid: offsetLabel,
    caption: offsetLabel,
  },
  ["id", "kind", "x", "y", "width", "height"],
);
const bridge = object(
  {
    from: id,
    to: id,
    at: fraction,
    tap: fraction,
    bore: positive,
    closed: flag,
    label: offsetLabel,
    difference: offsetLabel,
    differenceOffset: number,
  },
  ["from", "to"],
);
export const glassware = object(
  {type: {const: "glassware"}, ...layout, vessels: list(vessel, 1), bridges: list(bridge), annotations},
  [...base, "vessels"],
);
