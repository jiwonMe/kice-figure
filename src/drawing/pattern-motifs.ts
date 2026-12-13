import type {PatternStamp} from "./pattern-tile.js";
import {seeded} from "../graphics/seeded.js";
import {rad} from "../earth/orbit-geometry.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export const inkKinds = [
  "hatch",
  "dots",
  "brick",
  "crosses",
  "chevron",
  "bars",
  "pebbles",
  "grain",
  "fibers",
  "tile",
] as const;
export type InkKind = (typeof inkKinds)[number];

export interface InkPattern {
  kind: InkKind;
  seed?: number;
  length?: number;
  opacity?: number;
  /** Distance between rows, measured perpendicular to the layer. */
  spacing: number;
  /** Distance between symbols in the same row. */
  pitch?: number;
  angle?: number;
  size?: number;
  phase?: number;
  offset?: number;
  color?: string;
  symbols?: PatternStamp[];
}

export function hasColumns(kind: InkKind) {
  return !["hatch", "grain", "fibers"].includes(kind);
}
export function inkAngle(m: InkPattern) {
  return m.angle ?? (m.kind === "hatch" || m.kind === "fibers" ? 45 : 0);
}
export function inkPitch(m: InkPattern) {
  return m.pitch ?? m.spacing * ({brick: 2, crosses: 2, chevron: 2, bars: 1.65, pebbles: 1.9}[m.kind as string] ?? 1);
}
export function inkLength(m: InkPattern) {
  if (m.kind === "tile") return m.length ?? Math.min(m.spacing, inkPitch(m)) * 0.31;
  return m.length ?? (m.kind === "fibers" ? m.spacing * 2.5 : Math.min(m.spacing * 0.75, inkPitch(m) * 0.69));
}

const fmt = (v: number) => Math.round(v * 1000) / 1000;
const point = (x: number, y: number) => fmt(x) + "," + fmt(y);

/** All geometry is in the row's frame until the final rotation. Staggered rows
 * repeat after two steps, including when their first visible row is negative. */
export function motifPath(m: InkPattern, center: DiagramPoint, radius: number) {
  const theta = inkAngle(m) * rad,
    c = Math.cos(theta),
    s = Math.sin(theta),
    step = m.spacing,
    pitch = inkPitch(m),
    dx = (m.offset ?? 0) % pitch,
    dy = (m.phase ?? 0) % (step * 2),
    half = inkLength(m) / 2,
    rng = seeded(m.seed ?? 17);
  const n = Math.ceil(radius / step) + 3,
    count = Math.ceil(radius / pitch) + 2;
  if (!Number.isFinite(n + count) || n > 183 || count > 182) throw Error("Pattern density exceeds the drawing limit");
  const at = (u: number, v: number) => point(center.x + u * c + v * s, center.y - u * s + v * c);
  let d = "";
  for (let j = -n; j <= n; j++) {
    const v = j * step + dy;
    if (m.kind === "brick" && Math.abs(v) <= radius) d += "M" + at(-radius, v) + "L" + at(radius, v);
    if (Math.abs(v) > radius + Math.max(step, half)) continue;
    for (let i = -count; i <= count; i++) {
      const u = (i + (j % 2) * 0.5) * pitch + dx;
      if (u * u + v * v > (radius + Math.max(half, step)) ** 2) continue;
      switch (m.kind) {
        case "brick":
          d += "M" + at(u, v) + "L" + at(u, v + step);
          break;
        case "crosses":
          d += "M" + at(u - half, v) + "L" + at(u + half, v) + "M" + at(u, v - half) + "L" + at(u, v + half);
          break;
        case "chevron":
          d += "M" + at(u - half, v - half * 0.73) + "L" + at(u, v + half * 0.73) + "L" + at(u + half, v - half * 0.73);
          break;
        case "bars":
          d += "M" + at(u - half, v) + "L" + at(u + half, v);
          break;
        case "pebbles": {
          const a = half * (0.68 + 0.54 * rng()),
            b = a * (0.32 + 0.4 * rng()),
            x = u + (rng() - 0.5) * pitch * 0.24,
            y = v + (rng() - 0.5) * step * 0.37,
            angle = (rng() - 0.5) * 0.8,
            tilt = -inkAngle(m) - angle / rad;
          const arc = "A" + point(a, b) + " " + fmt(tilt) + " 0 1 ";
          const ax = a * Math.cos(angle),
            ay = -a * Math.sin(angle);
          const start = at(x - ax, y - ay);
          d += "M" + start + arc + at(x + ax, y + ay) + arc + start + "Z";
          break;
        }
      }
    }
  }
  return d;
}
