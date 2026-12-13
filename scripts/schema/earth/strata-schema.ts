import {
  annotations,
  base,
  flag,
  fraction,
  id,
  inkPattern,
  layout,
  list,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
const point = object(position, ["x", "y"]);
const stroke = {stroke: id, strokeWidth: {...number, minimum: 0}};
const horizon = object(
  {
    y: number,
    endY: number,
    points: list(point),
    smooth: flag,
    amplitude: {...number, minimum: 0},
    wavelength: positive,
    phase: number,
    dash: list(positive, 1),
    ...stroke,
  },
  ["y"],
);
const thickness = object({at: fraction, center: number, width: positive}, ["at", "center", "width"]);
const intrusion = object(
  {
    id,
    first: id,
    last: id,
    sections: list(thickness, 2),
    smooth: flag,
    faulted: flag,
    joinTop: flag,
    fill: id,
    pattern: inkPattern,
    label: offsetLabel,
    ...stroke,
  },
  ["id", "first", "last", "sections"],
);
const bed = object(
  {id, title: id, bottom: horizon, fill: id, pattern: inkPattern, continuousPattern: flag, label: offsetLabel},
  ["id", "bottom"],
);
const fragment = object(
  {
    id,
    source: id,
    ...position,
    width: positive,
    height: positive,
    angle: number,
    roughness: fraction,
    seed: {type: "integer"},
    ...stroke,
  },
  ["id", "source", "x", "y", "width", "height"],
);
export const strata = object(
  {
    type: {const: "strata"},
    ...layout,
    width: positive,
    stroke: id,
    surface: horizon,
    beds: list(bed, 1),
    fragments: list(fragment),
    intrusions: list(intrusion),
    fault: object(
      {
        first: id,
        last: id,
        startX: number,
        endX: number,
        startAt: fraction,
        endAt: fraction,
        throw: number,
        along: flag,
        strokeWidth: positive,
        stroke: id,
        dash: list(positive, 1),
        label: offsetLabel,
        endLabel: offsetLabel,
        arrows: flag,
      },
      ["first", "last", "startX", "endX"],
    ),
    annotations,
  },
  [...base, "width", "beds"],
);
