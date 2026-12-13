const string = {type: "string", minLength: 1};
const number = {type: "number"};
const positive = {type: "number", exclusiveMinimum: 0};
const nonnegative = {type: "number", minimum: 0};

export const nodeLinkSchema = {
  type: "object", additionalProperties: false,
  required: ["type", "nodes", "edges", "radius"],
  properties: {
    type: {const: "nodeLink"}, name: string,
    nodes: {type: "object", additionalProperties: false, required: ["data"],
      properties: {data: string, id: string, x: string, y: string, label: string}},
    edges: {type: "object", additionalProperties: false, required: ["data"],
      properties: {data: string, source: string, target: string, label: string, lane: string}},
    radius: positive, laneOffset: number, gap: nonnegative, labelOffset: number,
    fontSize: positive, nodeFontSize: positive, nodeStrokeWidth: nonnegative, strokeWidth: nonnegative,
    criticismKey: {type: "object", additionalProperties: false, required: ["x", "y", "width", "height", "exampleY", "exampleHeight"],
      properties: {x: number, y: number, width: positive, height: positive, exampleY: number, exampleHeight: positive,
        fontSize: positive, exampleFontSize: positive, separator: nonnegative, sampleSpan: positive, sampleDy: number,
        captionInset: nonnegative, captionDy: number, captionLineHeight: positive}},
    head: {type: "object", additionalProperties: false, properties: {width: positive, length: positive}}
  }
};
