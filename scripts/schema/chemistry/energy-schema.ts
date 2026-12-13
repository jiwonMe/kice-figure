import {
  annotations,
  base,
  flag,
  fraction,
  id,
  layout,
  list,
  number,
  object,
  position,
  positive,
  offsetLabel as label,
} from "../diagram-schema.js";

const count = {type: "integer", minimum: 1, maximum: 128};
const level = object(
  {
    id,
    y: number,
    n: count,
    energy: label,
    state: label,
    start: number,
    end: number,
    pattern: {enum: ["solid", "dash", "hidden"]},
    dash: list(positive, 1),
    strokeWidth: positive,
    stroke: id,
    step: object(position, ["x", "y"]),
    electron: object({angle: number, radius: positive, clockwise: flag}, ["angle"]),
  },
  ["id", "y"],
);
const wave = {cycles: count, amplitude: positive};
const photon = object({incoming: flag, at: fraction, gap: number, angle: number, length: positive, ...wave, label});
const carrier = object({band: id, index: {type: "integer", minimum: 0}}, ["band", "index"]);
const transition = object(
  {
    id,
    from: id,
    to: id,
    fromCarrier: carrier,
    toCarrier: carrier,
    x: number,
    angle: number,
    label,
    endLabel: label,
    double: flag,
    strokeWidth: positive,
    headSize: positive,
    photon,
  },
  ["id", "from", "to"],
);
const band = object(
  {
    id,
    level: id,
    side: {enum: ["above", "below"]},
    x: number,
    width: positive,
    height: positive,
    fill: id,
    occupied: fraction,
    carriers: list(fraction),
    radius: positive,
    label,
  },
  ["id", "level", "side", "x", "width", "height"],
);
const axisBreak = object({...position, width: positive, ...wave, gap: positive}, ["x", "y", "width"]);
const radial = object({start: number, sweep: {...positive, maximum: 360}, nucleusRadius: positive, caption: label});

export const energyLevels = object(
  {
    ...layout,
    type: {const: "energyLevels"},
    height: positive,
    width: positive,
    axisWidth: positive,
    axis: flag,
    title: label,
    rightTitle: label,
    radial,
    levels: list(level, 1),
    transitions: list(transition),
    bands: list(band),
    breaks: list(axisBreak),
    annotations,
  },
  [...base, "width", "height", "levels"],
);
