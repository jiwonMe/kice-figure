import {
  id,
  layout,
  base,
  position,
  annotations,
  flag,
  number,
  positive,
  offsetLabel,
  object,
  list,
  text,
  measurementSchema,
} from "../../diagram-schema.js";
const p = object(position, ["x", "y"]);
const knot = object({...position, in: p, out: p, smooth: flag}, ["x", "y"]);
const zero = {...number, minimum: 0};
const at = {oneOf: [zero, p]};
const line = {dash: list(positive, 1), strokeWidth: positive};
const label = {label: offsetLabel};
const {guide, angle} = measurementSchema({oneOf: [p, id]});
const hook = object({pulley: id, side: {enum: ["left", "right"]}, length: zero, offset: number}, [
  "pulley",
  "side",
  "length",
]);
const arrow = object(
  {
    length: number,
    angle: number,
    offset: number,
    gap: number,
    headSize: positive,
    strokeWidth: positive,
    inward: flag,
    ...label,
  },
  ["length"],
);
const body = object(
  {
    id,
    at: {oneOf: [...at.oneOf, hook]},
    width: positive,
    height: positive,
    hideThread: flag,
    shape: {enum: ["block", "ball"]},
    angle: number,
    lift: number,
    contact: {enum:["left","center","right"]},
    fill: text,
    ...line,
    ...label,
    caption: offsetLabel,
    arrow,
  },
  ["id", "at", "width"],
);
const wheel = object(
  {
    id,
    at,
    dx: number,
    dy: number,
    radius: positive,
    groove: {...positive, maximum: 1},
    armWidth: zero,
    pinRadius: zero,
    strokeWidth: positive,
    fill: text,
    ...label,
  },
  ["id", "at", "dx", "dy", "radius"],
);
const end = {oneOf: [p, id]};
const fraction = {...zero, maximum: 1};
const cord = object(
  {
    id,
    from: end,
    to: end,
    via: list(object({wheel: id, reverse: flag}, ["wheel"])),
    ...line,
    ...label,
    segment: {type: "integer", minimum: 0},
    cut: object({segment: {type: "integer", minimum: 0}, start: fraction, end: fraction, curl: number}, [
      "segment",
      "start",
      "end",
    ]),
  },
  ["id", "from", "to"],
);
const edge = {enum: ["normal","horizontal","vertical"]};
const band = object({from: zero, to: zero, thickness: positive, above: flag, startEdge:edge, endEdge:edge, fill: text, ...label}, [
  "from",
  "to",
  "thickness",
]);
const station = object({at: zero, radius: zero, ...label}, ["at"]);
export const inclineTrack = object(
  {
    type: {const: "inclineTrack"},
    ...layout,
    knots: list(knot, 2),
    bodies: list(body),
    wheels: list(wheel),
    cords: list(cord),
    bands: list(band),
    stations: list(station),
    guides: list({...guide, properties:{...guide.properties,normalOffset:number}}),
    angles: list(angle),
    annotations,
    dash: line.dash,
  },
  [...base, "knots"],
);
