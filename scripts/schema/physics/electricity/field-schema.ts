import {
  annotations,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  measurementSchema,
  number,
  object,
  position,
  positive,
  text,
} from "../../diagram-schema.js";

const coord = object(position, ["x", "y"]);
const anchor = {oneOf: [coord, id]};
const {guide, angle} = measurementSchema(anchor);
const dash = list(positive, 1);
const label = {label: text, haloWidth: positive, dx: number, dy: number, fontSize: positive};
const nonnegative = {type: "number", minimum: 0};
const tick = object({at: number, ...label, length: nonnegative, side: {enum: ["both", "positive", "negative"]}}, [
  "at",
]);
const axis = object(
  {
    min: number,
    max: number,
    angle: number,
    ...label,
    ticks: list(tick),
    tickGap: number,
    tickLength: nonnegative,
    headSize: positive,
    strokeWidth: positive,
  },
  ["min", "max"],
);
export const grid = object(
  {
    left: number,
    right: number,
    bottom: number,
    top: number,
    columns: list(number),
    rows: list(number),
    strokeWidth: positive,
    dash,
  },
  ["left", "right", "bottom", "top"],
);
const point = object(
  {
    ...position,
    id,
    ...label,
    kind: {enum: ["charge", "positive", "negative", "dot", "into", "out", "hidden", "sphere"]},
    motion: {enum: ["x", "y", "free"]},
    radius: positive,
    strokeWidth: positive,
    dash,
    fill: id,
    second: object(label),
  },
  ["id", "x", "y"],
);
const vector = object(
  {
    ...label,
    from: anchor,
    angle: number,
    length: positive,
    gap: nonnegative,
    strokeWidth: positive,
    headSize: positive,
    reference: number,
    angleLabel: text,
    angleRadius: positive,
    ripple: object({cycles: {type: "integer", minimum: 1, maximum: 128}, amplitude: positive}, ["cycles", "amplitude"]),
    trail: object({back: nonnegative, forward: nonnegative, strokeWidth: positive, dash}, ["back", "forward"]),
  },
  ["from", "angle", "length"],
);
const count = {type: "integer", minimum: 1, maximum: 40};
const region = object(
  {
    ...label,
    ...position,
    width: positive,
    height: positive,
    fill: id,
    border: {enum: ["none", "solid", "dash", "dot"]},
    strokeWidth: positive,
    direction: {enum: ["into", "out", "unknown", "parallel", "moments"]},
    angle: number,
    moments: {type: "array", items: {type: ["number", "null"]}, maxItems: 1600},
    momentFill: id,
    rows: count,
    columns: count,
    symbolSize: positive,
    symbolStrokeWidth: positive,
    sector: object({start: number, sweep: {...positive, maximum: 360}}),
    hiddenSymbols: {...list({type: "integer", minimum: 0, maximum: 1599}), maxItems: 1600, uniqueItems: true},
    insetX: fraction,
    insetY: fraction,
    topInset: fraction,
  },
  ["x", "y", "width", "height"],
);
const current = object({...label, at: number, reverse: flag, offset: number, length: positive, strokeWidth: positive});
const wire = {
  id,
  ...label,
  current,
  thickness: positive,
  rimWidth: positive,
  surface: {enum: ["tube", "metal", "solid"]},
  fill: id,
  dash,
};
const conductor = {
  oneOf: [
    object({...wire, kind: {const: "straight"}, from: coord, to: coord}, ["id", "kind", "from", "to"]),
    object(
      {
        ...wire,
        kind: {const: "loop"},
        center: coord,
        radius: positive,
        radiusY: positive,
        rotation: number,
        half: flag,
        halfStart: number,
      },
      ["id", "kind", "center", "radius"],
    ),
  ],
};
export const fieldDiagram = object(
  {
    ...layout,
    type: {const: "fieldDiagram"},
    unit: positive,
    radius: positive,
    snap: positive,
    xAxis: axis,
    yAxis: axis,
    grid,
    points: list(point),
    vectors: list(vector),
    wires: list(conductor),
    regions: list(region),
    guides: list(guide),
    angles: list(angle),
    annotations,
  },
  [...base, "unit", "points"],
);
