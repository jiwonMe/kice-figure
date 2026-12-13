import {flag, list, object, position} from "../diagram-schema.js";
const vector = object(position, ["x", "y"]);
export const knot = object({...position, in: vector, out: vector, smooth: flag}, ["x", "y"]);
export const contour = list(knot, 2);
