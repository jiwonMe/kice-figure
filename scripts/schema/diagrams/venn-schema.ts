import {annotations, offsetLabel, number, id as nonempty, positive, object} from "../diagram-schema.js";
const nonnegative = {...number, minimum: 0};
const mark = object(
  {
    type: {const: "setDiagram"},
    name: nonempty,
    x: number,
    y: number,
    annotations,
    sets: {
      type: "array",
      minItems: 1,
      items: object(
        {
          name: nonempty,
          x: number,
          y: number,
          rx: positive,
          ry: positive,
          angle: number,
          step: positive,
          phase: number,
          titleAngle: number,
        },
        ["name", "x", "y", "rx", "ry"],
      ),
    },
    regions: {
      type: "array",
      items: object(
        {
          members: {type: "array", uniqueItems: true, items: nonempty},
          label: nonempty,
          description: nonempty,
          angles: {type: "array", items: number},
          dx: number,
          dy: number,
          notes: {type: "array", items: offsetLabel},
        },
        ["members"],
      ),
    },
    universe: object({x: number, y: number, width: positive, height: positive, cornerRadius: nonnegative}, [
      "x",
      "y",
      "width",
      "height",
    ]),
    titles: object({fontSize: positive, padding: nonnegative, dy: number}),
    legend: object(
      {
        x: number,
        y: number,
        width: positive,
        title: nonempty,
        hideTitle: {type: "boolean"},
        fontSize: positive,
        titleSize: positive,
        rowHeight: positive,
        firstBaseline: number,
        inset: number,
        bottomPadding: nonnegative,
        titlePadding: number,
        membershipLabels: {type: "boolean"},
        columns: object({separator: nonnegative, description: nonnegative}),
      },
      ["x", "y", "width"],
    ),
    hatchStep: positive,
    hatchWidth: nonnegative,
    strokeWidth: nonnegative,
    fontSize: positive,
    labelPadding: nonnegative,
  },
  ["type", "sets", "regions"],
);
export const vennSchema = {
  ...mark,
  description:
    "겹침 영역에는 그 영역이 속한 집합 이름만 쓴다. 전체집합 테두리 안에서 어느 집합에도 속하지 않는 영역은 members를 빈 배열로 둔다.",
  anyOf: [
    {required: ["universe"]},
    {
      properties: {
        regions: {type: "array", items: {type: "object", properties: {members: {type: "array", minItems: 1}}}},
      },
    },
  ],
};
