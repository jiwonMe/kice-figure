import {annotations, base, flag, id, layout, list, number, object, offsetLabel, positive} from "../../diagram-schema.js";

const gray = {...number, minimum: 0, maximum: 255};
const strip = {
  width: positive,
  height: positive,
  period: positive,
  phase: number,
  dark: gray,
  light: gray,
  profile: {enum: ["soft", "linear", "cosine"]},
  measure: object(
    {
      start: number,
      cycles: positive,
      baseline: number,
      extension: number,
      clearance: number,
      dash: list(positive, 1),
      label: offsetLabel,
      headSize: positive,
    },
    ["start", "baseline"],
  ),
};
export const fringeStrip = object(strip, ["width", "height", "period"]);
const sample = object({id, at: number, offset: number, dot: positive, fill: id, label: offsetLabel, halo: positive}, [
  "id",
  "at",
]);
export const fringePattern = object(
  {
    type: {const: "fringePattern"},
    ...layout,
    ...strip,
    vertical: flag,
    samples: list(sample),
    title: offsetLabel,
    annotations,
  },
  [...base, "width", "height", "period"],
);
