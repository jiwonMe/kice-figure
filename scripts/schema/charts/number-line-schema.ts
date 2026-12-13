import {annotations, base, flag, id, layout, list, number, object, offsetLabel, positive} from "../diagram-schema.js";
const point = object(
  {
    at: number,
    kind: {enum: ["dot", "open", "tick", "minor"]},
    size: positive,
    side: {enum: ["before", "after", "both"]},
    strokeWidth: positive,
    label: offsetLabel,
  },
  ["at"],
);
const range = {from: number, to: number, offset: number};
const zoom = object({...range, dash: list(positive, 1)}, ["from", "to", "offset"]);
const end = {enum: ["dot", "open", "none"]};
const span = object(
  {
    ...range,
    kind: {enum: ["interval", "bars", "bracket", "box", "arrows"]},
    thickness: positive,
    strokeWidth: positive,
    fill: id,
    start: end,
    end,
    label: offsetLabel,
    zoom,
  },
  ["from", "to", "offset"],
);
export const numberLine = object(
  {
    type: {const: "numberLine"},
    ...layout,
    length: positive,
    vertical: flag,
    min: number,
    max: number,
    powers: flag,
    arrow: {enum: ["none", "end", "both"]},
    headSize: positive,
    cap: {...number, minimum: 0},
    origin: offsetLabel,
    title: offsetLabel,
    points: list(point),
    spans: list(span),
    annotations,
  },
  [...base, "length", "max"],
);
