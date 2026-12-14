import {base, object, layout, positive, number, fraction, flag, annotations, text} from "../diagram-schema.js";
import {sectionKinds, sectionLabels} from "../../../src/math/sections/types.js";
const length = {type: "number", minimum: 0};
const perLabel = (field: unknown) => Object.fromEntries(sectionLabels.map((k) => [k, field]));

export const sectionSolid = object(
  {
    ...layout,
    type: {const: "sectionSolid"},
    section: {enum: sectionKinds},
    expression: {
      type: "string",
      pattern: "\\S",
      maxLength: 224,
      description:
        "Nonnegative f(x) for the base. Use x, k, pi, e, + - * / ^ sqrt sin cos tan sec abs ln exp and parentheses.",
    },
    start: number,
    end: number,
    k: number,
    slice: fraction,
    xScale: positive,
    yScale: positive,
    zScale: positive,
    xAngle: {type: "number", minimum: 0, maximum: 80},
    yAngle: {type: "number", minimum: 1, maximum: 89},
    xMin: number,
    xMax: number,
    yMin: number,
    yMax: number,
    curveMin: number,
    curveMax: number,
    dashedOutside: flag,
    dashedRear: flag,
    showSlice: flag,
    showGuides: flag,
    showAxes: flag,
    startBefore: length,
    startAfter: length,
    endBefore: length,
    endAfter: length,
    tone: fraction,
    sliceTone: fraction,
    ...perLabel(text),
    offsets: object(perLabel(object({dx: number, dy: number}))),
    annotations,
  },
  [...base, "section", "expression", "start", "end", "xScale", "yScale", "zScale", "xAngle", "yAngle"],
);
