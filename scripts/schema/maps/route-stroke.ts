import {positive} from "../diagram-schema.js";

export const routeStroke = {
  track: {enum: ["double", "rail"]},
  innerRatio: {type: "number", minimum: 0.05, maximum: 0.95},
  tieSpacing: positive,
};
