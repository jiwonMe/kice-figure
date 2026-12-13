import {
  annotations,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  measurementSchema,
  number,
  object,
  offsetLabel,
  position,
  positive,
  text,
} from "../../diagram-schema.js";

const dash = list(positive, 1);
const nonnegative = {...number, minimum: 0},
  sweep = {...positive, maximum: 360};
const anchor = {oneOf: [id, object(position, ["x", "y"])]};
const heading = {
  oneOf: [id, number, object({normal: {enum: [1, -1]}}, ["normal"]), object({reverse: id}, ["reverse"])],
};
const guide = {
  oneOf: [anchor, object({node: id, direction: heading, distance: number}, ["node", "direction", "distance"])],
};
const normal = object({angle: number, forward: nonnegative, backward: nonnegative, dash, strokeWidth: positive});
const props = {id, label: offsetLabel, dot: positive, normal};
const node = {
  oneOf: [
    object({...props, ...position}, ["id", "x", "y"]),
    object({...props, on: id, at: number}, ["id", "on", "at"]),
  ],
};
const rim = {id, stroke: id, hidden: flag, strokeWidth: positive, dash};
const boundary = {
  oneOf: [
    object({...rim, kind: {const: "line"}, from: anchor, to: anchor}, ["id", "kind", "from", "to"]),
    object({...rim, kind: {const: "arc"}, center: anchor, radius: positive, start: number, sweep}, [
      "id",
      "kind",
      "center",
      "radius",
    ]),
  ],
};
const part = {id, fill: id, strokeWidth: nonnegative, label: offsetLabel};
const medium = {
  oneOf: [
    object({...part, polygon: list(anchor, 3)}, ["id", "polygon"]),
    object({...part, rim: id, inner: id, start: number, sweep}, ["id", "rim"]),
  ],
};
const emitter = object({length: positive, width: positive, fill: id}, ["length", "width"]);
const ray = object(
  {id, via: list(id, 2), heads: list(fraction), headSize: positive, strokeWidth: positive, dash, emitter},
  ["id", "via"],
);
const angle = object(
  {
    at: id,
    from: heading,
    to: heading,
    radius: positive,
    square: flag,
    label: text,
    fontSize: positive,
    dx: number,
    dy: number,
    leader: flag,
  },
  ["at", "from", "to", "radius"],
);
const prop = {
  oneOf: [
    object({id, kind: {const: "eye"}, at: anchor, size: positive, angle: number}, ["id", "kind", "at", "size"]),
    object(
      {
        id,
        kind: {enum: ["pencil", "rod"]},
        at: anchor,
        end: anchor,
        image: anchor,
        width: positive,
        extension: positive,
        strokeWidth: positive,
        tipLength: positive,
        capLength: positive,
        fill: id,
        dash,
      },
      ["id", "kind", "at", "end", "image", "width"],
    ),
  ],
};
export const rayDiagram = object(
  {
    type: {const: "rayDiagram"},
    ...layout,
    nodes: list(node),
    boundaries: list(boundary),
    media: list(medium),
    rays: list(ray),
    objects: list(prop),
    angles: list(angle),
    guides: list(measurementSchema(guide).guide),
    annotations,
  },
  [...base, "nodes", "rays"],
);
