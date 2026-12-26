import {stampKinds,symbolLimit} from "../../src/drawing/pattern-tile.js"
import {inkKinds} from "../../src/drawing/pattern-motifs.js";
export const id = {type: "string", pattern: "\\S"};
export const number = {type: "number"};
export const positive = {type: "number", exclusiveMinimum: 0};
export const count = {type: "integer", minimum: 1, maximum: 256};
export const fraction = {type: "number", minimum: 0, maximum: 1};
export const flag = {type: "boolean"};
export const object = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object",
  additionalProperties: false,
  properties,
  ...(required.length ? {required} : {}),
});
export const imprint = object({source:id,part:id,disabled:flag},["source","part"]);
export const position = {x: number, y: number};
export const inkPattern = object(
  {kind: {enum: [...inkKinds]}, symbols:{type:"array",maxItems:symbolLimit,items:object({kind:{enum:[...stampKinds]},u:fraction,v:fraction,angle:number,scale:{...positive,maximum:8}},["kind","u","v"])}, pitch:positive,offset:number,angle: number, spacing: positive, size: positive, phase: number, color: id,seed:{type:"integer"},length:positive,opacity:fraction},
  ["kind", "spacing"],
);
export const label = {
  text: {type: "string"},
  fontSize: positive,
  font: id,
  italic: flag,
  angle: number,
  align: {enum: ["left", "center", "right"]},
  fill: id,
  haloWidth: positive,
  stroke: id,
  strokeWidth: positive,
};
export const labelFrame = object({width: positive, height: positive, corner: {type: "number", minimum: 0}}, [
  "width",
  "height",
]);
export const offsetLabel = object(
  {
    text: {type: "string"},
    font: id,
    fill: id,
    dx: number,
    dy: number,
    fontSize: positive,
    mathSize: positive,
    align: label.align,
    leading: positive,
    emptyLineHeight: {...number, minimum: 0},
    box: labelFrame,
    circle: positive,
    leader: flag,
    leaderPath: {enum:["xFirst","yFirst"]},
    leaderLine: count,
    leaderGap: {...number, minimum: 0},
    knockout: flag,
    haloWidth: {...number, minimum: 0},
  },
  ["text"],
);
const tail = object({...position, at: fraction, width: positive, bend: number}, ["x", "y"]);
const noteBox = object({...labelFrame.properties, tail}, ["width", "height"]);
export const annotations = {
  type: "array",
  items: {
    oneOf: [
      object(
        {
          kind: {const: "line"},
          ...position,
          x2: number,
          y2: number,
          strokeWidth: positive,
          dash: {type: "array", items: positive, minItems: 1},
        },
        ["kind", "x", "y", "x2", "y2"],
      ),
      object({kind: {const: "north"}, ...position, x2: number, y2: number, strokeWidth: positive}, [
        "kind",
        "x",
        "y",
        "x2",
        "y2",
      ]),
      object({...position, ...label, box: noteBox, leading: positive}, ["text", "x", "y"]),
      object(
        {
          kind: {const: "arrow"},
          ...position,
          x2: number,
          y2: number,
          headLength: positive,
          headWidth: positive,
          double: flag,
          strokeWidth: positive,
        },
        ["kind", "x", "y", "x2", "y2"],
      ),
    ],
  },
};
export const text = {type: "string"};
export const list = (items: unknown, minItems = 0) => ({type: "array", items, minItems});
export const layout = {name: id, ...position, strokeWidth: positive, fontSize: positive};
export const base = ["type", "x", "y"];

export function measurementSchema(anchor: object) {
  const dash = list(positive, 1);
  const label = {label: text, dx: number, dy: number, fontSize: positive};
  const guide = object(
    {
      from: anchor,
      to: anchor,
      kind: {enum: ["line", "arrow", "double", "dimension", "lengthArc", "spring", "wave"]},
      stroke: id,
      radius: positive,
      coils: {...count, maximum: 128},
      lead: {...number, minimum: 0},
      invert: flag,
      axis: {enum: ["x", "y","aligned"]},
      baseline: number,
      extension: number,
      gap: positive,
      dash,
      strokeWidth: positive,
      bend: number,
      headSize: positive,
      ...label,
    },
    ["from", "to"],
  );
  const angle = object(
    {
      vertex: anchor,
      from: anchor,
      to: anchor,
      radius: positive,
      square: flag,
      haloWidth: {...number, minimum: 0},
      ...label,
    },
    ["vertex", "from", "to", "radius"],
  );
  return {guide, angle};
}
