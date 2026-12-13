import {annotations, base, count, id, layout, list, number, object, offsetLabel, positive} from "../diagram-schema.js";
const zero = {...number, minimum: 0};
const anchor = {oneOf: [number, id, object({edge: {type: "integer", minimum: 0}}, ["edge"])]};
const band = object(
  {end: number, fill: id, highlight: id, gap: zero, divider: {enum: ["line", "dashed", "none"]}, label: offsetLabel},
  ["end"],
);
const twist = object({length: positive, turns: {...positive, maximum: 64}, height: positive}, ["length", "turns"]);
const curve = object({out: number, in: number, end: number}, ["out", "in", "end"]);
const output = object(
  {
    gap: number,
    dy: number,
    length: positive,
    strokeWidth: positive,
    headSize: positive,
    headWidth: positive,
    label: offsetLabel,
    target: offsetLabel,
  },
  ["length"],
);
const row = object(
  {
    output,
    id,
    y: number,
    start: number,
    height: positive,
    style: {enum: ["bar", "tube", "arrow", "axis"]},
    strokeWidth: zero,
    head: zero,
    cap: positive,
    face: {enum: ["left", "right"]},
    bands: list(band, 1),
    curve,
    left: twist,
    right: twist,
    rungs: object({row: id, count, width: positive}, ["row", "count"]),
    label: offsetLabel,
  },
  ["id", "y", "height", "bands"],
);
const site = object(
  {
    id,
    row: id,
    at: number,
    radius: positive,
    tick: positive,
    dash: list(positive, 1),
    strokeWidth: positive,
    arrowFrom: {enum: ["top", "bottom"]},
    reading: object({width: positive, fill: id, rows: {...list(id), uniqueItems: true}}, ["rows", "width"]),
    arrow: positive,
    head: positive,
    label: offsetLabel,
    caption: offsetLabel,
  },
  ["id", "row", "at"],
);
const span = object(
  {
    row: id,
    from: anchor,
    to: anchor,
    side: {enum: ["top", "bottom"]},
    style: {enum: ["brace", "square", "dimension"]},
    gap: zero,
    depth: positive,
    extension: zero,
    dash: list(positive, 1),
    inset: zero,
    strokeWidth: positive,
    label: offsetLabel,
  },
  ["row", "from", "to", "side"],
);
const envelope = object({rx: positive, ry: positive, strokeWidth: positive, label: offsetLabel}, ["rx", "ry"]);
export const intervalStrip = object(
  {
    ...layout,
    type: {const: "intervalStrip"},
    unit: positive,
    rows: list(row, 1),
    sites: list(site),
    spans: list(span),
    envelope,
    annotations,
  },
  [...base, "unit", "rows"],
);
