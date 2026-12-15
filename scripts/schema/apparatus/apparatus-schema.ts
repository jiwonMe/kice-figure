import {
  annotations,
  base,
  count,
  flag,
  fraction,
  id,
  layout,
  list,
  measurementSchema,
  number,
  object,
  offsetLabel,
  position,
  positive,
} from "../diagram-schema.js";
import {knot} from "../drawing/curve-schema.js";
const point = object(position, ["x", "y"]);
const pin = {
  enum: [
    "target",
    "center",
    "seat",
    "base",
    "jack",
    "top",
    "left",
    "right",
    "hook",
    "leftRope",
    "rightRope",
    "readout",
    "leadA",
    "leadB",
  ],
};
const anchor = {
  oneOf: [
    point,
    id,
    object({unit: id, pin, dx: number, dy: number}, ["unit"]),
    object({between: {...list(id, 2), maxItems: 2}, at: fraction, dx: number, dy: number}, ["between"]),
  ],
};
const {guide, angle} = measurementSchema(anchor);
const cable = object(
  {
    id,
    from: anchor,
    to: anchor,
    out: point,
    in: point,
    knots: list(knot),
    dash: list(positive, 1),
    strokeWidth: positive,
  },
  ["id", "from", "to"],
);
const waves = object(
  {count, pitch: positive, gap: positive, spread: {...positive, maximum: 179}, radius: positive, strokeWidth: positive},
  ["count", "pitch"],
);
const nonnegative = {...number, minimum: 0};
const portion = {...positive, maximum: 1};
const hang = object(
  {
    at: {enum: ["hook", "leftRope", "rightRope"]},
    offset: number,
    kind: {enum: ["cord", "spring", "none"]},
    coils: count,
    radius: positive,
    corners: {enum: ["top", "bottom", "both"]},
    cornerSize: positive,
    label: offsetLabel,
    strokeWidth: positive,
  },
  ["at"],
);
const scale = object({
  style: {enum: ["digital", "pan", "column"]},
  reading: offsetLabel,
  stacked: flag,
  segments: flag,
  plateHeight: positive,
  buttons: {type: "integer", minimum: 0, maximum: 3},
  plate: portion,
  screen: portion,
  columnX: number,
  columnHeight: positive,
});
const stand = object({overhang: number, reach: number, altitude: positive, foot: positive, round: flag});
const gauge = object({extension: nonnegative, ticks: count, max: positive, fontSize: positive});
const cylinder = object({
  horizontal: flag,
  arc: positive,
  first: id,
  last: id,
  face: {enum: ["first", "last", "both"]},
  hidden: flag,
  shaded: flag,
});
const magnet = object({
  first: {enum: ["N", "S"]},
  horizontal: flag,
  split: {...positive, exclusiveMaximum: 1},
  symbols: flag,
  fontSize: positive,
  relief: flag,
});
const coil = object({
  vertical: flag,
  turns: {...count, maximum: 400},
  depth: positive,
  startLead: nonnegative,
  endLead: nonnegative,
  reverse: flag,
});
const charge = object(
  {
    tip: flag,
    sign: {enum: ["positive", "negative"]},
    count,
    size: positive,
    spacing: nonnegative,
    strokeWidth: positive,
    start: number,
    sweep: {...number, minimum: -360, maximum: 360},
  },
  ["sign", "count"],
);
const pedestal = object({foot: positive, stem: positive, collar: nonnegative});
const kind = {
  enum: [
    "metalSphere",
    "chargingRod",
    "solenoid",
    "scale",
    "stand",
    "springScale",
    "ceiling",
    "floor",
    "pulley",
    "load",
    "magnet",
    "cylinder",
    "bench",
    "cart",
    "speaker",
    "sensor",
    "microphone",
    "meter",
    "laptop",
    "rail",
    "gate",
    "block",
  ],
};
const unit = object(
  {
    id,
    kind,
    charge,
    pedestal,
    openBack: flag,
    hang,
    coil,
    corner: nonnegative,
    scale,
    stand,
    gauge,
    cylinder,
    magnet,
    coupled: flag,
    spokes: flag,
    ...position,
    width: positive,
    height: positive,
    support: id,
    depth: point,
    backWidth: positive,
    skew: number,
    fill: id,
    strokeWidth: positive,
    label: offsetLabel,
    caption: offsetLabel,
    legs: positive,
    radius: positive,
    angle: number,
    face: {enum: ["front", "side"]},
    grille: flag,
    stops: flag,
    foreground: flag,
    waves,
    tilt: number,
    screenSkew: number,
    openEnd: flag,
    display: {enum: ["wave", "peak", "empty"]},
  },
  ["id", "kind", "x", "y", "width", "height"],
);
export const apparatusScene = object(
  {
    type: {const: "apparatusScene"},
    ...layout,
    units: list(unit, 1),
    cables: list(cable),
    guides: list(guide),
    angles: list(angle),
    annotations,
  },
  [...base, "units"],
);
