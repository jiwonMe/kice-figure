import {
  annotations,
  base,
  flag,
  layout,
  list,
  measurementSchema,
  object,
  offsetLabel,
  position,
} from "../diagram-schema.js";
const {guide, angle} = measurementSchema(object(position, ["x", "y"]));
export const drawingGuide = {
  ...object(
    {
      type: {const: "drawingGuide"},
      ...layout,
      guides: list(guide),
      angles: list({...angle, properties: {...angle.properties, rays: flag}}),
      formula: offsetLabel,
      annotations,
    },
    base,
  ),
  anyOf: [
    ...["guides", "angles", "annotations"].map((key) => ({
      required: [key],
      properties: {[key]: {type: "array", minItems: 1}},
    })),
    {required: ["formula"]},
  ],
};
