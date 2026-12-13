import {
  annotations,
  base,
  flag,
  id,
  layout,
  list,
  number,
  object,
  offsetLabel as label,
  positive,
  text,
} from "../diagram-schema.js";
const reference = object({id, at: number, label, arrow: flag, dash: list(positive, 1), strokeWidth: positive}, [
  "id",
  "at",
]);
const separation = object({reference: id, dy: number, label, headSize: positive}, ["reference"]);
const line = object({id, at: {oneOf: [number, id]}, width: positive, label, separation}, ["id", "at"]);
const range = object({from: id, to: id, height: positive, label}, ["from", "to"]);
const row = object(
  {
    id,
    y: number,
    height: positive,
    kind: {enum: ["absorption", "emission"]},
    label,
    lines: list(line),
    ranges: list(range),
  },
  ["id", "y", "height", "lines"],
);
export const spectrum = object(
  {
    ...layout,
    type: {const: "spectrum"},
    width: positive,
    min: number,
    max: number,
    lineWidth: positive,
    step: positive,
    references: list(reference),
    rows: list(row, 1),
    ticks: list(object({at: number, text}, ["at"])),
    title: label,
    annotations,
  },
  [...base, "width", "min", "max", "rows"],
);
