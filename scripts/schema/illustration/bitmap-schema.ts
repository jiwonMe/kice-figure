import {base, layout, object, number, flag, positive, fraction, position, annotations} from "../diagram-schema.js";
import {plateTips} from "../../../src/illustration/bitmap-types.js";

const point = object(position, ["x", "y"]);
const ends = {a: point, b: point};
const pen = {
  stroke: {type: "string", pattern: "^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"},
  strokeWidth: positive,
  size: positive,
  halo: {...number, minimum: 0},
  dash: {type: "array", minItems: 2, maxItems: 12, items: positive},
  hidden: flag,
  locked: flag,
};
const text = {
  text: {type: "string", maxLength: 2048},
  fontSize: positive,
  italic: flag,
  frame: {enum: ["none", "rect", "circle", "round"]},
  font: {enum: ["kice:gothic", "kice:serif", "kice:math"]},
};
const bend = {via: point, curve: flag, tip: {enum: [...plateTips]}};
export const bitmapPlate = object(
  {
    ...layout,
    annotations,
    type: {const: "bitmapPlate"},
    width: positive,
    height: positive,
    opacity: fraction,
    url: {type: "string", maxLength: 16000000, pattern: "^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$"},
    notes: {
      type: "array",
      maxItems: 512,
      items: {
        oneOf: [
          object({kind: {const: "label"}, ...position, ...text, ...pen}, ["kind", "x", "y", "text"]),
          object({kind: {const: "point"}, ...position, hollow: flag, ...pen}, ["kind", "x", "y"]),
          object({kind: {const: "leader"}, ...ends, ...bend, ...text, ...pen}, ["kind", "a", "b", "text"]),
          object({kind: {const: "dimension"}, ...ends, offset: number, ...text, ...pen}, ["kind", "a", "b", "text"]),
          object({kind: {enum: ["line", "arrow"]}, ...ends, ...bend, double: flag, ...pen}, ["kind", "a", "b"]),
          object({kind: {enum: ["box", "ellipse"]}, ...ends, fill: pen.stroke, ...pen}, ["kind", "a", "b"]),
        ],
      },
    },
  },
  [...base, "width", "height", "url", "notes"],
);
