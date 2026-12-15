import {imprint, object, number, id as nonempty, positive} from "../diagram-schema.js";

const nonnegative = {...number, minimum: 0};
const dataSource = object({data: nonempty}, ["data"]);
const cellStyle = {
  fit: {type: "boolean"},
  font: nonempty,
  fontSize: positive,
  lineHeight: positive,
  padding: nonnegative,
  dx: number,
  dy: number,
  align: {enum: ["left", "center", "right"]},
  fill: nonempty,
};
const cellText = {anyOf: [{type: "string"}, number]},
  span = {type: "integer", minimum: 1};
const border = object({
  style: {enum: ["solid", "dashed", "dotted", "double", "none"]},
  width: positive,
  color: nonempty,
});
const borders = object({top: border, right: border, bottom: border, left: border});
const cellLayout = {...cellStyle, colSpan: span, rowSpan: span, borders};
const tableCell = {
  oneOf: [
    cellText,
    object(
      {
        ...cellLayout,
        text: {...cellText, description: "문장 안의 [[(가)]]는 답란, __단서__는 밑줄이다. 줄바꿈으로 행을 나눈다."},
        blankWidth: {...positive, description: "셀 안의 답란 너비. 글자와 셀 크기에 맞춰 조정한다."},
        justify: {type: "boolean", description: "마지막 줄을 제외한 문단의 어절 사이 간격을 셀 폭에 맞춘다."},
        answerLine: {oneOf: [{const: true}, object({inset: nonnegative, dy: number, strokeWidth: nonnegative})]},
      },
      ["text"],
    ),
    object(
      {
        ...cellLayout,
        diagonal: object(
          {
            top: cellText,
            bottom: cellText,
            direction: {enum: ["down", "up"]},
            bend: {type: "number", minimum: 0, maximum: 0.42},
            strokeWidth: nonnegative,
            insetY: nonnegative,
            fit: {type: "boolean"},
          },
          ["top", "bottom"],
        ),
      },
      ["diagonal"],
    ),
    object({...cellLayout, fraction: {type: "array", minItems: 2, maxItems: 2, items: cellText}}, ["fraction"]),
  ],
};
const cellAddress = {type: "string", pattern: "^[A-Za-z]{1,5}[1-9][0-9]{0,6}$"};
const layout = object(
  {
    type: {const: "table"},
    imprint,
    name: nonempty,
    x: number,
    y: number,
    width: {
      ...positive,
      description:
        "고정 열을 제외한 폭을 자동 열에 균등 배분한다. 정적 표는 첫 행의 병합을 포함한 열 수까지 생략된 뒷열을 자동으로 채운다.",
    },
    snap: {type: "boolean", description: "자동 분할한 열과 고정 행의 누적 경계를 표 원점 기준 정수로 맞춘다."},
    caption: object({text: nonempty, align: cellStyle.align, fontSize: positive, font: nonempty, gap: nonnegative}, [
      "text",
    ]),
    pairs: {
      ...object({
        side: {enum: ["left", "right"]},
        gapX: nonnegative,
        gapY: nonnegative,
        labelFill: nonempty,
      }),
      description:
        "거리·빈도 비교표. 위에서부터 셀을 1, 2, …, n개씩 쓴다. left는 각 행의 마지막, right는 첫 번째 칸에 항목 이름을 둔다. 빈 삼각형에는 셀을 넣지 않는다.",
    },
    tear: object(
      {
        start: {...cellAddress, description: "찢김을 시작하는 셀 주소. 예를 들어 C4부터 오른쪽 아래를 가린다."},
        steps: {type: "array", minItems: 1, maxItems: 15, items: cellAddress, uniqueItems: true},
        side: {enum: ["left", "right"]},
        inset: nonnegative,
        dx: number,
        slope: {...number, minimum: -1, maximum: 1},
        roughness: {...nonnegative, maximum: 1},
        shadow: nonnegative,
        seed: {type: "integer", minimum: 0, maximum: 999999},
      },
      ["start"],
    ),
    doubleRules: {
      type: "array",
      minItems: 1,
      items: {
        ...object({afterRow: span, afterColumn: span, offset: {type: "number", not: {const: 0}}}),
        oneOf: [{required: ["afterRow"]}, {required: ["afterColumn"]}],
      },
    },
    columns: {type: "array", minItems: 1, items: object({...cellStyle, width: positive, field: nonempty})},
    rows: {
      type: "array",
      items: object({...cellStyle, height: positive, cells: {type: "array", items: tableCell}}, ["cells"]),
    },
    from: dataSource,
    rowHeight: positive,
    choices: object({
      header: {type: "boolean"},
      numbering: {enum: ["circled", "parentheses", "number", "latin"]},
      numberSize: positive,
      numberGap: nonnegative,
      underlineWidth: nonnegative,
      underlineOffset: number,
    }),
    digitSpacing: nonnegative,
    ...cellStyle,
    stroke: nonempty,
    strokeWidth: nonnegative,
    cornerRadius: nonnegative,
  },
  ["type", "x", "y"],
);
export const tableSchema = {
  ...layout,
  description:
    "표와 표제를 조판한다. 셀 서식은 표, 열, 행, 셀 순서로 덮어쓴다. from의 행은 고정 행 아래에 이어 붙인다. 대각선 머리글은 한 셀 안의 diagonal.top과 diagonal.bottom에 입력한다. 양끝만 꺾으려면 diagonal.bend에 폭의 비율(예: 0.1)을 준다.",
  allOf: [
    {not: {required: ["choices", "tear"]}},
    {
      if: {required: ["pairs"]},
      then: {
        not: {anyOf: ["from", "choices", "tear", "doubleRules"].map((name) => ({required: [name]}))},
        properties: {rows: {type: "array", minItems: 2, maxItems: 256}},
      },
    },
    {
      if: {required: ["from"]},
      then: {
        not: {anyOf: [{required: ["choices"]}, {required: ["tear"]}]},
        required: ["columns"],
        properties: {columns: {type: "array", items: {type: "object", required: ["field"]}}},
      },
      else: {required: ["rows"]},
    },
    {
      if: {required: ["width"]},
      else: {
        required: ["columns"],
        properties: {columns: {type: "array", items: {type: "object", required: ["width"]}}},
      },
    },
    {
      if: {required: ["columns"]},
      else: {
        properties: {
          rows: {
            type: "array",
            minItems: 1,
            items: [{type: "object", properties: {cells: {type: "array", minItems: 1}}}],
          },
        },
      },
    },
  ],
};
