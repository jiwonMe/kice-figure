import {tidy} from "./source.js";
import type {Frame, Vec} from "./types.js";

/** ClassGeo centers the frame and preserves the unit aspect in its integer
 * print viewBox. Rounding can leave a sub-pixel strip at either side. */
export function coordinates(f: Frame, view: {width: number; height: number}) {
  const scale = Math.min(view.width / f.width, view.height / f.height);
  const ox = (view.width - f.width * scale) / 2 - f.x * scale;
  const oy = (view.height + f.height * scale) / 2 + f.y * scale;
  const canvas = ({x, y}: Vec): Vec => ({x: ox + scale * x, y: oy - scale * y});
  const world = ({x, y}: Vec): Vec => ({x: tidy((x - ox) / scale), y: tidy((oy - y) / scale)});
  return {canvas, world, scale};
}
export const length = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y);
