import {annotations, base, flag, layout, number, object, positive} from "../diagram-schema.js";
import {duration, limits, roads} from "../../../src/physics/suspension/types.js";

function range([minimum, maximum]: readonly [number, number]) {
  return {...number, minimum, maximum};
}
const vehicle = {mass: range(limits.mass), stiffness: range(limits.stiffness), dampingRatio: range(limits.dampingRatio)};
const inputs = {
  ...vehicle,
  speed: range(limits.speed),
  heightMm: range(limits.heightMm),
  lengthM: range(limits.lengthM),
  gapM: range(limits.gapM),
  road: {enum: Object.keys(roads)},
  time: range([0, duration]),
  view: {enum: ["time", "frequency"]},
  compare: flag,
  reference: object(vehicle, Object.keys(vehicle)),
};
export const suspensionLab = object(
  {type: {const: "suspensionLab"}, ...layout, width: positive, ...inputs,
    output: {enum: ["both", "scene", "graphs"]}, annotations},
  [...base, "width", ...Object.keys(inputs)],
);
