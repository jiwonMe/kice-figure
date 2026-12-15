import {annotations, base, flag, id, imprint, number, object, position, positive} from "../diagram-schema.js";
import {spinnerLimit} from "../../../src/diagrams/spinner/geometry.js";

const length = {...number, minimum: 0};
export const examSpinner = object(
  {
    type: {const: "examSpinner"},
    name: id,
    ...position,
    radius: positive,
    slices: {
      type: "array",
      minItems: 2,
      maxItems: spinnerLimit,
      items: object({
        title: {type: "string"},
        text: {type: "string"},
        weight: {...positive, minimum: 0.000001, maximum: 1000000},
        fill: id,
        dx: number,
        dy: number,
      }),
    },
    angle: {...number, description: "첫 칸의 시작 각도. 12시부터 시계 방향으로 증가한다."},
    pointer: {...number, description: "원판과 독립적으로 회전하는 화살표의 방향."},
    showPointer: flag,
    stand: flag,
    rim: length,
    shadow: length,
    stroke: id,
    strokeWidth: positive,
    fontSize: positive,
    titleSize: positive,
    leading: positive,
    fit: flag,
    imprint,
    annotations,
  },
  [...base, "radius", "slices"],
);
