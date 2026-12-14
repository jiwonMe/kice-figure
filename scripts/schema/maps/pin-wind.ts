import {positive, number, id, object} from "../diagram-schema.js";
const obs = {type: "array", items: {type: "number", minimum: 0, maximum: 100}};
export const windRose = object(
  {
    values: {
      oneOf: [
        {...obs, minItems: 8, maxItems: 8},
        {...obs, minItems: 16, maxItems: 16},
      ],
    },
    radius: positive,
    dx: number,
    dy: number,
  },
  ["values"],
);
export const windStyle = object(
  {
    radius: positive,
    strokeWidth: positive,
    step: positive,
    zero: {type: "number", minimum: 0, maximum: 0.8},
    rings: {type: "integer", minimum: 1, maximum: 5},
    fill: id,
    legend: object(
      {
        x: number,
        y: number,
        width: positive,
        height: positive,
        radius: positive,
        fontSize: positive,
        label: {type: "string"},
        sample: {enum: ["line", "fill"]},
        opening: {enum: ["east", "west"]},
        frameWidth: {type: "number", minimum: 0},
      },
      ["x", "y"],
    ),
  },
  ["radius"],
);
