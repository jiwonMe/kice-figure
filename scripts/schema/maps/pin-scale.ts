import {id, positive, number, flag, object, list} from "../diagram-schema.js";
const nonnegative = {...number, minimum: 0};
const legend = object(
  {
    x: number,
    y: number,
    title: {type: "string"},
    unit: {type: "string"},
    fontSize: positive,
    width: positive,
    padding: nonnegative,
    gap: nonnegative,
    spacing: nonnegative,
    strokeWidth: nonnegative,
    frame: flag,
  },
  [],
);
const style = {strokeWidth: nonnegative, legend};
export const pinScale = {
  oneOf: [
    object({...style, mode: {const: "area"}, referenceValue: positive, referenceRadius: positive, fill: id}, [
      "mode",
      "referenceValue",
      "referenceRadius",
    ]),
    object(
      {
        ...style,
        mode: {const: "bands"},
        bands: {
          ...list(
            object({min: nonnegative, radius: positive, fill: id, label: {type: "string"}}, ["min", "radius", "fill"]),
            1,
          ),
          maxItems: 9,
        },
      },
      ["mode", "bands"],
    ),
  ],
};
