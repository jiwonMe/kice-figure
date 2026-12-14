import {number, positive} from "../diagram-schema.js";
export const intervalFields = {low: number, high: number};
export const breakFields = {
  ...intervalFields,
  at: {...positive, exclusiveMaximum: 1},
  gap: positive,
  wavelength: positive,
  amplitude: {...number, minimum: 0},
  strokeWidth: positive,
};
