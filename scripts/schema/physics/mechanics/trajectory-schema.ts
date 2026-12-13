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
} from "../../diagram-schema.js";
const p = object(position, ["x", "y"]);
const arc = object(
  {
    id,
    start: p,
    end: p,
    rise: number,
    sway: number,
    sweep: {...number, minimum: -359, maximum: 359},
    mode: {
      enum: [
        "free",
        "levelStart",
        "levelEnd",
        "verticalStart",
        "verticalEnd",
        "verticalToLevel",
        "levelToVertical",
        "circular",
        "straight",
      ],
    },
    line: {enum: ["dashed", "solid", "hidden"]},
    dash: list(positive, 1),
    stroke: id,
    strokeWidth: positive,
  },
  ["id", "start", "end", "rise"],
);
const vector = object(
  {
    length: number,
    gap: number,
    angle: number,
    strokeWidth: positive,
    headLength: positive,
    headWidth: positive,
    label: offsetLabel,
  },
  ["length"],
);
const point = object(
  {
    arc: id,
    at: {anyOf: [fraction, {const: "peak"}]},
    kind: {enum: ["dot", "ball", "outline", "ghost", "direction", "none"]},
    radius: positive,
    strokeWidth: {...number, minimum: 0},
    fill: id,
    dash: list(positive, 1),
    center: positive,
    contact: object({angle: number, dot: positive, rim: {type: "boolean"}, relative: {type: "boolean"}}, ["angle"]),
    reverse: {type: "boolean"},
    label: offsetLabel,
    vector,
  },
  ["arc", "at"],
);
export const trajectory = object(
  {type: {const: "trajectory"}, ...layout, arcs: list(arc, 1), points: list(point), annotations},
  [...base, "arcs"],
);
