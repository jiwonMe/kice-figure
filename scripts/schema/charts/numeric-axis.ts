import {number, flag, object, offsetLabel, positive} from "../diagram-schema.js";
const index = {type: "integer", minimum: 1, maximum: 64};
const zero = {...number, minimum: 0};
export const tickLabels = {
  type: "object",
  propertyNames: {pattern: "^-?[0-9]+(\\.[0-9]+)?(e[+-]?[0-9]+)?$"},
  additionalProperties: {type: "string"},
};
export const numericAxis = object(
  {
    min: number,
    max: number,
    step: positive,
    subdivisions: index,
    labelOffset: {type: "integer", minimum: 0, maximum: 63},
    labels: tickLabels,
    tickLength: zero,
    labelGap: number,
    minLabelInset: number,
    hideZero: flag,
    hidden: flag,
    title: offsetLabel,
  },
  ["max"],
);
