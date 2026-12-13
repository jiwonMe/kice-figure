import {annotations, base, layout, list, number, object, offsetLabel, positive} from "../diagram-schema.js";
const gap = {...number, minimum: 0};
const group = object({boxes: list({type: "string", pattern: "^[↑↓]{0,8}$"}, 1), gapBefore: gap, label: offsetLabel}, [
  "boxes",
]);
export const orbitalBoxes = object(
  {
    type: {const: "orbitalBoxes"},
    ...layout,
    width: positive,
    height: positive,
    gap,
    groups: list(group, 1),
    spinHeight: positive,
    spacing: positive,
    headSize: positive,
    headWidth: positive,
    spinWidth: positive,
    label: offsetLabel,
    annotations,
  },
  [...base, "width", "height", "groups"],
);
