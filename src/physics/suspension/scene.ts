import {ellipse} from "../../graphics/projected.js";
import {fixed, frame, roadHeight, type Series} from "./model.js";
import type {RoadInput} from "./types.js";
import {frontAxle, rearAxle, shell, tire, tireRadius, type PartPlacement, type VehiclePath} from "./vehicle.js";

export interface Stroke {
  d: string;
  pen: number;
  fill?: string;
  stroke?: string;
  dash?: number[];
}
export interface Label {
  x: number;
  y: number;
  text: string;
  size: number;
  align?: "left" | "right";
}
export interface Part {
  paths: VehiclePath[];
  at: PartPlacement;
}
export const sceneWidth = 960, sceneHeight = 232;
const ground = 202, front = 387, scale = 0.205;
const meters = (frontAxle - rearAxle) * scale / 2.76;
const rear = front - 2.76 * meters;
const radius = tireRadius * scale * 0.92;

function coil(x: number, top: number, bottom: number) {
  const pitch = (bottom - top - 18) / 6;
  let d = "M" + [x, top] + "v7";
  for (let i = 0; i < 6; i++) {
    const y = top + 7 + i * pitch;
    d += "C" + [x - 25, y + pitch * 0.24, x - 12, y + pitch * 0.45, x, y + pitch * 0.5]
      + "C" + [x + 25, y + pitch * 0.74, x + 12, y + pitch * 0.95, x, y + pitch];
  }
  return d + "V" + bottom;
}

/** The rear contact is a geometric follower, not a second mass. The detail
 * diagram shows the single, front corner used by both plots. The vertical
 * scale stays fixed throughout a run, including near resonance. */
export function scene(m: RoadInput, result: Series, time: number) {
  const state = frame(m, result, time);
  const {body, distance, road} = state;
  const lift = Math.min(0.25, 18 / Math.max(result.travel, m.heightMm));
  const y = (x: number) => ground - lift * roadHeight(m, distance + (x - front) / meters);
  const wheel = (x: number): Part => ({
    paths: tire,
    at: {x, y: y(x) - radius, scale: radius / tireRadius, rotation: distance * meters / radius * 180 / Math.PI % 360},
  });
  const chassis: Part = {
    paths: shell,
    at: {x: front - frontAxle * scale, y: ground - radius - 520 * scale - lift * body, scale},
  };
  const parts = [wheel(rear), wheel(front), chassis];
  const lines: Stroke[] = [];
  const path = (d: string, pen = 1.6, fill?: string, stroke?: string, dash?: number[]) =>
    lines.push({d, pen, fill, stroke, dash});
  let surface = "", hatches = "";
  for (let x = 0; x <= sceneWidth; x += 2) surface += (x ? "L" : "M") + x + "," + +y(x).toFixed(2);
  const offset = distance * meters % 16;
  for (let x = 16 - offset; x <= sceneWidth; x += 16) {
    if (x < 7) continue;
    hatches += "M" + [+x.toFixed(2), +y(x).toFixed(2)] + "l-7 9";
  }
  path(hatches, 1.1, undefined, "#777");
  path(surface, 1.9);
  if (m.speed > 0) {
    path("M456 96H547", 2);
    path("M558 96L541 90L545 96L541 102Z", 0, "black");
  }

  // The leader is attached to the hub. The spring and the telescoping
  // damper share their two end plates, which move with X and Y.
  const hub = parts[1].at.y;
  const mag = Math.min(0.73, 32 / (result.travel + m.heightMm));
  const top = 57 - mag * body, bottom = 148 - mag * road;
  path(ellipse({x: front, y: hub - 11}, 37, 37), 1.2, undefined, "#555", [6, 5]);
  path("M" + [front + 37, hub - 11] + "L" + [596, bottom + 4] + "H675", 1.2, undefined, "#555", [6, 5]);
  path("M683 " + (top - 24) + "h132v24H683Z", 1.8, "#e4e4e4");
  path(coil(715, top, bottom), 2);
  path("M783 " + top + "V" + (bottom - 27) + "m-13 0h26", 2.5);
  path("M766 " + (bottom - 45) + "v34h34v-34M783 " + (bottom - 11) + "v11", 2);
  path("M675 " + bottom + "h148v7H675Z", 1.6, "#ccc");
  const labels: Label[] = [
    {x: 506, y: 73, text: +fixed(m.speed) + " km/h", size: 18},
    {x: 749, y: top - 13, text: "차체", size: 16},
    {x: 688, y: (top + bottom) / 2, text: "용수철", align: "right", size: 16},
    {x: 815, y: bottom - 29, text: "감쇠기", align: "left", size: 16},
    {x: 835, y: bottom + 3, text: "노면", align: "left", size: 16},
  ];
  return {parts, lines, labels, state, detail: {top, bottom}};
}
