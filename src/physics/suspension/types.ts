import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";

export const roads = {
  bump: "과속방지턱",
  dip: "움푹 팬 노면",
  double: "두 개의 방지턱",
  wave: "연속 요철",
  flat: "평탄한 노면",
} as const;
export type Road = keyof typeof roads;

/** Physical inputs are independent of the page scale. */
export interface Suspension {
  mass: number; // sprung mass per corner, kg
  stiffness: number; // kN/m
  dampingRatio: number; // ζ, independent of mass and stiffness
}
export interface RoadInput {
  road: Road;
  speed: number; // km/h
  heightMm: number;
  lengthM: number;
  gapM: number; // clear distance between successive bumps
}
export type ResponseView = "time" | "frequency";
export interface SuspensionLabMark extends DiagramPoint, RoadInput, Suspension {
  type: "suspensionLab";
  name?: string;
  width: number;
  /** A saved frame in seconds. Playing the animation never mutates the figure. */
  time: number;
  view: ResponseView;
  output?: "both" | "scene" | "graphs";
  reference: Suspension;
  compare: boolean;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}

export const limits = {
  mass: [150, 450],
  stiffness: [10, 55],
  dampingRatio: [0, 1.5],
  speed: [0, 60],
  heightMm: [10, 70],
  lengthM: [0.5, 8],
  gapM: [0, 20],
} as const;

export const vehicles = {
  "기본형": {mass: 300, stiffness: 24, dampingRatio: 0.205},
  "감쇠 조정": {mass: 329.63, stiffness: 25.51, dampingRatio: 0.25},
  "부드러운 현가장치": {mass: 320, stiffness: 17, dampingRatio: 0.27},
  "단단한 현가장치": {mass: 320, stiffness: 38, dampingRatio: 0.37},
} satisfies Record<string, Suspension>;

export const duration = 8;
export const approach = 6; // m from the initial front contact to the first obstacle
export const maxHz = 10;

export function suspensionOf({mass, stiffness, dampingRatio}: Suspension): Suspension {
  return {mass, stiffness, dampingRatio};
}
export function vehicleName(v: Suspension) {
  return Object.entries(vehicles).find(([, p]) =>
    p.mass === v.mass && p.stiffness === v.stiffness && p.dampingRatio === v.dampingRatio,
  )?.[0] ?? "사용자 설정";
}
export function makeLab(cx: number, cy: number, unit = 1): SuspensionLabMark {
  return {
    type: "suspensionLab",
    x: cx - 300 * unit,
    y: cy - 156 * unit,
    width: 600 * unit,
    fontSize: 12 * unit,
    strokeWidth: unit,
    ...vehicles["감쇠 조정"],
    road: "bump",
    speed: 30,
    heightMm: 30,
    lengthM: 1,
    gapM: 1,
    time: 0,
    view: "time",
    reference: {...vehicles["기본형"]},
    compare: true,
  };
}
