const id = {type: "string", minLength: 1};
const positive = {type: "number", exclusiveMinimum: 0};
const size = {width: positive, height: positive};
const terminals = {from: id, to: id};
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: "object",
  additionalProperties: false,
  required,
  properties
});
const part = (name: string, required: Record<string, unknown>, optional = {}) =>
  object(
    {
      id,
      kind: {const: name},
      strokeWidth: positive,
      ...required,
      ...optional
    },
    ["id", "kind", ...Object.keys(required)]
  );

export const extraSchemas = [
  part(
    "transistor",
    {
      variant: {enum: ["npn", "pnp"]},
      ports: object({base: id, collector: id, emitter: id})
    },
    {radius: positive, contactRadius: positive, bold: {type: "boolean"}}
  ),
  part(
    "transistor",
    {
      variant: {const: "layers"},
      ports: object({left: id, right: id, base: id}),
      ...size
    },
    {
      contactRadius: positive,
      fontSize: positive,
      regions: {type: "array", minItems: 3, maxItems: 3, items: {type: "string"}}
    }
  ),
  part("concealed", {...terminals, ...size, text: id}, {fontSize: positive, offset: {type: "number"}}),
  ...["oscilloscope", "ledModule", "piezoIgniter", "loopAntenna"].map((name) => part(name, {...terminals, ...size})),
  part("indicatorLed", terminals, {thickness: positive})
];
