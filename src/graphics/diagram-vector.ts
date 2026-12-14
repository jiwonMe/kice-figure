import type {DiagramPoint} from "./diagram-types.js";
import {rad} from "../earth/orbit-geometry.js";

export function offsetPoint(a: DiagramPoint, angle: number, length: number) {
  return {x: a.x + length * Math.cos(angle * rad), y: a.y - length * Math.sin(angle * rad)};
}
export const directionOf = (a: DiagramPoint, b: DiagramPoint) => Math.atan2(a.y - b.y, b.x - a.x) / rad;
export const between = (a: DiagramPoint, b: DiagramPoint, t = 0.5) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** The north sign is drawn in the local frame of the upright. */
export function northPath(a: DiagramPoint, b: DiagramPoint, widthScale = 1, armAt = 0.3) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const v = (d: number) => [a.x + x * armAt + y * d * widthScale, a.y + y * armAt - x * d * widthScale].join(",");
  return "M" + a.x + "," + a.y + "L" + b.x + "," + b.y + "L" + v(0.334) + "L" + v(-0.127);
}
