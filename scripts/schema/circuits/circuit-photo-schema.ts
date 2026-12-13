const number = {type: "number"};
const positive = {type: "number", exclusiveMinimum: 0};
const string = {type: "string", pattern: "\\S"};
const offset = {
  type: "object",
  additionalProperties: false,
  required: ["dx", "dy"],
  properties: {dx: number, dy: number}
};

export const extraSchemas = [
  {
    type: "object",
    additionalProperties: false,
    required: ["kind", "id", "ports", "radius"],
    properties: {
      kind: {const: "phototube"},
      id: string,
      ports: {
        type: "object",
        additionalProperties: false,
        required: ["anode", "cathode"],
        properties: {anode: string, cathode: string}
      },
      radius: positive,
      anodeRadius: positive,
      anodeStyle: {enum: ["dot", "sphere"]},
      plateWidth: positive,
      strokeWidth: positive,
      plateSpan: {type: "number", exclusiveMinimum: 0, maximum: 180},
      plateLeader: {...offset, properties: {...offset.properties, angle: number}},
      light: {
        type: "object",
        additionalProperties: false,
        required: ["source", "target"],
        properties: {
          source: offset,
          target: offset,
          strokeWidth: positive,
          headLength: positive,
          headWidth: positive,
          lamp: {type: "boolean"},
          leader: offset
        }
      }
    }
  }
];
