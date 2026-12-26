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
} from "../diagram-schema.js";
const nonnegative = {...number, minimum: 0},
  dash = list(positive, 1);
const label = offsetLabel;
const at = {oneOf: [number, id, object({from: id, to: id, fraction}, ["from", "to"])]};
const feature = {
  oneOf: [
    object({kind: {const: "relay"}, at, label, scale: positive}, ["kind", "at"]),
    object({kind: {const: "stimulus"}, at, label, length: positive, headSize: positive, caption: label}, [
      "kind",
      "at",
    ]),
    object({kind: {const: "break"}, at, size: positive, onRuler: flag}, ["kind", "at"]),
    object(
      {
        kind: {const: "box"},
        at,
        width: positive,
        height: positive,
        corner: nonnegative,
        dash,
        strokeWidth: positive,
        label,
      },
      ["kind", "at", "width", "height"],
    ),
  ],
};
const fiber = object(
  {
    id,
    y: number,
    start: number,
    end: number,
    plain: flag,
    scale: positive,
    variant: {enum: [1, 2, 3, 4]},
    label,
    hollow: flag,
    strokeWidth: positive,
    coreWidth: nonnegative,
    myelinCount: {type: "integer", minimum: 0, maximum: 64},
    myelinHeight: positive,
    myelinGap: nonnegative,
    myelinFill: id,
    schwannNuclei: flag,
    features: list(feature),
  },
  ["id", "y", "start", "end"],
);
const site = object(
  {id, at: number, from: id, to: id, above: nonnegative, below: nonnegative, label, value: label, hidden: flag},
  ["id", "at"],
);
const distance = object({row: id, from: id, to: id, offset: number, headSize: positive, label}, [
  "row",
  "from",
  "to",
  "offset",
]);
const ruler = object({y: number, ticks: list(number), height: positive, label, strokeWidth: positive}, ["y"]);
export const nerveDiagram = object(
  {
    type: {const: "nerveDiagram"},
    ...layout,
    unit: positive,
    scale: positive,
    fibers: list(fiber, 1),
    sites: list(site, 1),
    distances: list(distance),
    ruler,
    dash,
    lineWidth: positive,
    annotations,
  },
  [...base, "unit", "fibers", "sites"],
);
