import {id, number, positive, count, fraction, flag, object, position, label, annotations} from "../diagram-schema.js";
import {extraSchemas as apparatus} from "./circuit-apparatus-schema.js";
import {extraSchemas as photo} from "./circuit-photo-schema.js";
import {extraSchemas as semiconductor} from "./circuit-semiconductor-schema.js";

const route = {
  oneOf: [
    object({mode: {enum: ["horizontalFirst", "verticalFirst"]}}, ["mode"]),
    object({viaX: number}, ["viaX"]),
    object({viaY: number}, ["viaY"]),
    object({via: {type: "array", items: id, minItems: 1}}, ["via"])
  ]
};
const wire = {id, from: id, to: id, route, strokeWidth: positive};
const terminal = {enum: ["from", "to"]};
const part = (kinds: string[], options: Record<string, unknown>) => {
  const shared = {
    kind: {enum: kinds},
    label: {oneOf: [id, object({...label, dx: number, dy: number}, ["text"])]},
    labels: {type: "array", items: object({...label, dx: number, dy: number}, ["text", "dx", "dy"])},
    placement: object({segment: {type: "integer", minimum: 0}, at: fraction}),
    ...options
  };
  return [
    object({...wire, ...shared}, ["kind", "id", "from", "to"]),
    object({id, wire: id, strokeWidth: positive, ...shared}, ["kind", "id", "wire"])
  ];
};
const blade = {radius: positive, lineWidth: positive, bladeLength: positive, angle: number};
const plates = {gap: positive, plateLength: positive, lineWidth: positive};
const components = [
  ...part(["resistor", "variableResistor", "inductor"], {
    length: positive,
    amplitude: positive,
    turns: count,
    flip: flag,
    lineWidth: positive
  }),
  ...part(["battery"], {...plates, positive: terminal, cells: count, shortLength: positive, longWidth: positive}),
  ...part(["capacitor"], {
    ...plates,
    fill: id,
    dielectric: object({fill: id, coverage: fraction, anchor: {enum: ["top", "bottom", "left", "right"]}}, [
      "fill",
      "coverage"
    ]),
    dimension: object(
      {
        text: id,
        side: {enum: ["top", "bottom"]},
        offset: positive,
        fontSize: positive,
        inset: number,
        extension: positive,
        labelGap: positive,
        labelPosition: {enum: ["inside", "outside"]},
        strokeWidth: positive
      },
      ["text"]
    )
  }),
  ...part(["acSource"], {radius: positive, amplitude: positive, lineWidth: positive}),
  ...part(["ammeter", "voltmeter", "galvanometer"], {
    radius: positive,
    fontSize: positive,
    mode: {enum: ["ac", "dc", "plain"]}
  }),
  ...part(["switch"], {
    ...blade,
    length: positive,
    rest: {enum: ["center", "near", "far"]},
    state: {enum: ["open", "closed"]}
  }),
  ...part(["box", "pnJunction"], {
    length: positive,
    thickness: positive,
    fill: id,
    sections: count,
    lineWidth: positive,
    regions: {type: "array", items: {type: "string"}, minItems: 1},
    fontSize: positive
  }),
  object(
    {
      id,
      kind: {const: "selector"},
      strokeWidth: positive,
      ...blade,
      ports: object({common: id, a: id, b: id, c: id}, ["common", "a", "b"]),
      selected: {enum: ["a", "b", "c", null]}
    },
    ["id", "kind", "ports", "selected"]
  ),
  object(
    {
      id,
      kind: {const: "powerSupply"},
      from: id,
      to: id,
      width: positive,
      height: positive,
      offset: number,
      textOffset: number,
      text: {type: "string"},
      fontSize: positive,
      strokeWidth: positive,
      radius: positive,
      polarity: terminal
    },
    ["id", "kind", "from", "to", "width", "height", "offset"]
  ),
  ...photo,
  ...semiconductor,
  ...apparatus
];

export const circuitSchema = object(
  {
    type: {const: "circuit"},
    name: id,
    ...position,
    width: positive,
    height: positive,
    strokeWidth: positive,
    nodes: {type: "array", items: object({id, ...position, dot: positive, contact: positive}, ["id", "x", "y"])},
    wires: {type: "array", items: object(wire, ["id", "from", "to"])},
    components: {type: "array", items: {oneOf: components}},
    annotations
  },
  ["type", "nodes", "components"]
);
