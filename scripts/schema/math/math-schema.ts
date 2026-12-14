import {base, id, object, position, positive} from "../diagram-schema.js";
import {maxSourceLength} from "../../../src/math/source.js";

export const mathDiagram = object(
  {
    type: {const: "mathDiagram"},
    name: id,
    ...position,
    width: positive,
    dsl: {
      type: "string",
      maxLength: maxSourceLength,
      pattern: "\\S",
      description:
        "Editable KICEDraw / ClassGeo DSL. Use the preset and update named declarations for geometric relationships. Print width @printWidthMm defaults to 60.",
    },
  },
  [...base, "width", "dsl"],
);
