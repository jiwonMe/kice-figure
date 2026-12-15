import art from "./traces.json" with {type: "json"};
import type {Picture} from "./picture.js";
import {drawing} from "./contours.js";
import type {ContourDrawingMark} from "../drawing/contour-types.js";

export type Instrument = keyof typeof art.drawings;

// Keep a single unpositioned master at each static size. Animated positions
// use the layer's origin. Rotating the wind turbine never grows the cache.
const masters = new Map<string, ContourDrawingMark>();
export function stamp(p: Picture, id: Instrument, title: string, x: number, y: number, w: number,
  h?: number, angle = 0, colors = art.palette) {
  const source = art.drawings[id];
  const height = h ?? w * source.h / source.w;
  const key = [id, w, height, ...colors].join("/");
  let part = !angle && masters.get(key);
  if (!part) {
    const transform = "rotate(" + angle + ") scale(" + [w / source.w, height / source.h] + ")";
    part = drawing(title, source.paths.map(([color, d]) =>
      ({d: String(d), transform, fill: colors[+color], width: 0, stroke: "none"})));
    if (!angle) masters.set(key, part);
  }
  p.use({...part, name: title, x, y});
  return height;
}
