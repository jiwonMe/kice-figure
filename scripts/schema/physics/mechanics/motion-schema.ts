import {
  annotations,
  base,
  count,
  flag,
  id,
  layout,
  list,
  measurementSchema,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../../diagram-schema.js";

const dash = list(positive, 1);
const anchor = {
  oneOf: [
    number,
    object(position, ["x", "y"]),
    object({body: id, edge: {enum: ["left", "right", "top", "bottom", "center", "baseLeft", "baseRight"]}}, ["body"]),
  ],
};
const contact = object({body: id, side: {enum: ["left", "right", "top"]}, offset: number}, ["body", "side"]);
const arrow = object(
  {
    length: {...number, not: {const: 0}},
    axis: {enum: ["x", "y"]},
    inward: flag,
    gap: number,
    offset: number,
    headSize: positive,
    strokeWidth: positive,
    label: offsetLabel,
  },
  ["length"],
);
const sound = object({
  facing: {enum: ["left", "right", "both"]},
  mount: {enum: ["stand", "wheels", "suspended"]},
  head: {enum: ["horn", "bulb"]},
  aperture: positive,
  depth: positive,
  neck: positive,
  offset: number,
  post: positive,
  baseHeight: positive,
  wheel: positive,
  hub: flag,
  frequency: offsetLabel,
  waves: object(
    {
      count,
      pitch: positive,
      gap: {...number, minimum: 0},
      spread: {...positive, maximum: 90},
      radius: positive,
      stroke: id,
      strokeWidth: positive,
    },
    ["count", "pitch"],
  ),
});
const body = object(
  {
    id,
    at: {oneOf: [number, contact]},
    width: positive,
    height: positive,
    lift: number,
    shape: {enum: ["block", "ball", "tray", "trolley", "cart", "car", "cube", "stone", "speaker", "soundMeter"]},
    sound,
    fill: id,
    strokeWidth: positive,
    dash,
    corner: {...number, minimum: 0},
    rim: positive,
    floor: positive,
    leftEnd: flag,
    rightEnd: flag,
    label: offsetLabel,
    title: offsetLabel,
    arrow,
  },
  ["id", "at"],
);
const wall = object(
  {side: {enum: ["left", "right"]}, width: positive, height: positive, fill: id, shadow: flag, label: offsetLabel},
  ["side", "width", "height"],
);
const tick = object({at: number, kind: {enum: ["tick", "dot", "gate", "none"]}, size: positive, label: offsetLabel}, [
  "at",
]);
const interval = object({from: number, to: number, thickness: positive, fill: id, label: offsetLabel}, [
  "from",
  "to",
  "thickness",
]);
const spring = object({from: anchor, to: anchor, radius: positive, coils: count, strokeWidth: positive, held: flag}, [
  "from",
  "to",
  "radius",
]);
const road = object(
  {height: positive, skew: number, fill: id, dash, centerColor: id, centerWidth: positive, laneGuides: flag},
  ["height"],
);
export const motionTrack = object(
  {
    type: {const: "motionTrack"},
    ...layout,
    length: positive,
    size: positive,
    axis: object({label: offsetLabel, headSize: positive}),
    surface: offsetLabel,
    caption: offsetLabel,
    road,
    turnRadius: positive,
    bodies: list(body, 1),
    walls: list(wall),
    intervals: list(interval),
    ticks: list(tick),
    springs: list(spring),
    guides: list(measurementSchema(anchor).guide),
    annotations,
  },
  [...base, "length", "bodies"],
);
