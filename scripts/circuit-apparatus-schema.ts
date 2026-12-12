const string = {type: "string", minLength: 1};
const number = {type: "number"};
const positive = {type: "number", exclusiveMinimum: 0};
const count = {type: "integer", minimum: 1, maximum: 128};
const flag = {type: "boolean"};
const pair = {from: string, to: string};
const point = {x: number, y: number};
const frame = {...point, width: positive, height: positive};
const fields = (required: Record<string, unknown>, optional: Record<string, unknown> = {}) => ({
  type: "object",
  additionalProperties: false,
  properties: {...required, ...optional},
  required: Object.keys(required)
});
const part = (kind: string, required: Record<string, unknown>, optional: Record<string, unknown> = {}) =>
  fields({id: string, kind: {const: kind}, ...required}, {strokeWidth: positive, ...optional});

export const extraSchemas = [
  part("transformer", {
    ports: fields({primaryStart: string, primaryEnd: string, secondaryStart: string, secondaryEnd: string}),
    primaryTurns: count,
    secondaryTurns: count,
    core: {
      oneOf: [
        fields(
          {
            style: {const: "frame"},
            ...frame,
            depth: positive,
            rise: positive,
            leg: positive,
            yoke: positive,
            fill: string,
            sideFill: string,
            topFill: string,
            primaryTop: number,
            secondaryTop: number
          },
          {secondaryLeg: positive, innerFill: string, secondaryRise: positive}
        ),
        fields({style: {const: "rod"}, ...frame}),
        fields({style: {const: "air"}, top: number, height: positive, width: positive}, {gap: positive}),
        fields({style: {const: "radio"}, width: positive})
      ]
    }
  }),
  part(
    "cylinderResistor",
    {...pair, diameter: positive, endRadius: positive},
    {
      fill: string,
      split: fields({fraction: {type: "number", exclusiveMinimum: 0, exclusiveMaximum: 1}, fill: string}),
      tap: string
    }
  ),
  part(
    "electrochemicalCell",
    {...pair, electrodeWidth: positive, electrodeLength: positive, electrolyteY: number},
    {
      electrodeFinish: {enum: ["polished", "matte", "brushed"]},
      vessels: {type: "array", items: fields(frame), minItems: 1, maxItems: 2},
      glass: positive,
      bridge: fields(frame),
      chamber: fields({left: number, right: number, base: number, portTop: number, portBottom: number}),
      perspective: flag
    }
  ),
  part("electrolysisKit", {...pair, height: positive}, {bubbles: flag}),
  part("indicatorLamp", {...pair, top: number, size: positive}, {bend: positive, lit: flag}),
  part("benchSupply", {...pair, width: positive, height: positive}, {outlet: fields(point)}),
  part("patchCord", {...pair, bendX: number}, {loopY: number, color: string}),
  part("fieldCapacitor", {...pair, plateWidth: positive, depth: positive}, {showFields: flag}),
  part("tuningCapacitor", {...pair, gap: positive, plateLength: positive}),
  part("antenna", {terminal: string, width: positive}),
  part("ground", {terminal: string, width: positive}),
  part("speaker", {...pair, width: positive}, {waves: count})
];
