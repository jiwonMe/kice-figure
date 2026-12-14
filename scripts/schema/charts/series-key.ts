import {number, positive, position, flag, object} from "../diagram-schema.js";
const zero = {...number, minimum: 0};
const index = {type: "integer", minimum: 1, maximum: 64};
export const legend = object(
  {
    ...position,
    fontSize: positive,
    frame: flag,
    padding: zero,
    gap: zero,
    columns: index,
    rowHeight: positive,
    swatchWidth: positive,
    swatchHeight: positive,
    width: positive,
    strokeWidth: zero,
  },
  ["x", "y"],
);
