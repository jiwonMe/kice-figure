import {annotations, base, layout, fraction, number, positive, id, object, text} from "../diagram-schema.js";
const distance = {...number, minimum: 0};
export const examPaper = object(
  {
    ...layout,
    annotations,
    type: {const: "examPaper"},
    width: positive,
    height: positive,
    binding: {enum: ["plain", "clip", "wire", "ring", "fold", "board"]},
    edge: {enum: ["top", "left", "bottom", "right"]},
    at: fraction,
    size: positive,
    rings: {type: "integer", minimum: 2, maximum: 96},
    pages: {type: "integer", minimum: 1, maximum: 8},
    offset: distance,
    corner: distance,
    ruling: {enum: ["none", "lines", "grid"]},
    pitch: positive,
    margin: distance,
    title: text,
    titleAt: fraction,
    stroke: id,
    fill: id,
    pageFill: id,
    ruleColor: id,
  },
  [...base, "width", "height"],
);
