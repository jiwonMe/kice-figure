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
} from "../../diagram-schema.js";
const width = {strokeWidth: positive};
const style = {...width, dash: list(positive, 1)};
const angleMark = object({radius: positive, label: offsetLabel, ...width}, ["radius"]);
const measure = object({bend: number, ...style, label: offsetLabel}, ["bend"]);
const pose = object(
  {
    id,
    angle: {...number, minimum: -180, maximum: 180},
    ghost: flag,
    ...style,
    ropeDash: list(positive, 1),
    ropeWidth: positive,
    radius: positive,
    fill: id,
    shaded: flag,
    dot: positive,
    label: offsetLabel,
    caption: offsetLabel,
    angleMark,
    measure,
  },
  ["id", "angle"],
);
const arc = object(
  {from: id, to: id, offset: number, arrow: flag, trimStart: fraction, trimEnd: fraction, headSize: positive, ...style},
  ["from", "to"],
);
const vertical = object({length: positive, square: number, ...style});
const height = object(
  {
    from: id,
    to: {oneOf: [id, number]},
    x: number,
    label: offsetLabel,
    extension: {...number, minimum: 0},
    ...style,
    outside: positive,
    headSize: positive,
  },
  ["from", "to", "x"],
);
export const pendulum = object(
  {
    type: {const: "pendulum"},
    ...layout,
    length: positive,
    radius: positive,
    positions: list(pose, 1),
    arc,
    vertical,
    heights: list(height),
    annotations,
  },
  [...base, "length", "radius", "positions"],
);
