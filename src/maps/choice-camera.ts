import type {MapObject} from "./map-places.js";
import {moveMap} from "./map-edit.js";
import {mapProjection} from "./world-projection.js";
import {degreeText} from "./graticule-layout.js";
import type {WorldMapMark, Graticule} from "./world-types.js";
import {printLabelWidth} from "../print/typography.js";

/** Offset of the fitted subject as a fraction of the frame. Stable through
 * reordering and changes to the number of columns. Not saved as metadata. */
export type ChoiceCamera = {x: number; y: number; zoom: number};
export const fittedCamera: ChoiceCamera = {x: 0, y: 0, zoom: 1};
export const cameraKey = (ids: string[]) => [...ids].sort().join("/");
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const wrap = (x: number) => ((x + 540) % 360) - 180;
export function choiceCamera({x, y, zoom}: ChoiceCamera): ChoiceCamera {
  return {x: clamp(x, -0.45, 0.45), y: clamp(y, -0.45, 0.45), zoom: clamp(zoom, 0.55, 3.5)};
}
export function zoomChoice(camera: ChoiceCamera, factor: number, x = 0, y = 0) {
  const zoom = choiceCamera({...camera, zoom: camera.zoom * factor}).zoom;
  const k = zoom / camera.zoom;
  return choiceCamera({zoom, x: x + (camera.x - x) * k, y: y + (camera.y - y) * k});
}

/** The fitted maps here are Miller crops. Choose readable round coordinates
 * in visual space, including across the date line and on very small islands. */
export function choiceCoordinates(m: WorldMapMark, mode: "ticks" | "line", camera: ChoiceCamera = fittedCamera) {
  const {width, height, centralMeridian: lon} = m;
  const project = mapProjection(m);
  const lat = clamp(project.invert!([width / 2, height / 2])![1], -89.95, 89.95);
  const scale = Math.min(height, width) * 0.076;
  const angular = width / m.scale;
  const stepMax = angular > 110 ? 30 : angular > 40 ? 20 : 10;
  const output: Graticule[] = [];
  for (const axis of ["lon", "lat"] as const) {
    const horizontal = axis === "lat";
    const anchor = horizontal ? lat : lon;
    const limit = horizontal ? height : width;
    let best = Infinity;
    let chosen = 0;
    for (const step of [30, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001]) {
      if (step > stepMax) continue;
      const middle = Math.round(anchor / step);
      for (const n of [middle, middle - 1, middle + 1]) {
        const degrees = +(horizontal ? n * step : wrap(n * step)).toFixed(3);
        if (horizontal && Math.abs(degrees) >= 90) continue;
        const xy = project(horizontal ? [lon, degrees] : [degrees, lat]);
        if (!xy) continue;
        const ratio = xy[horizontal ? 1 : 0] / limit;
        if (ratio < 0.16 || ratio > 0.84) continue;
        const cost = Math.abs(ratio - 0.5) + 0.092 * Math.log2(stepMax / step);
        if (cost < best) {
          chosen = degrees;
          best = cost;
        }
      }
    }
    if (!Number.isFinite(best)) continue;
    const end = (horizontal ? camera.x : camera.y) < -0.06;
    const g: Graticule = {axis, degrees: chosen, mode, edge: end ? "end" : "start"};
    const text = degreeText(g);
    const size = Math.min(scale, (width * 0.264) / printLabelWidth(text, 1, "kice:math"));
    g.fontSize = +size.toFixed(3);
    g.strokeWidth = +Math.max(0.1, size * 0.05).toFixed(3);
    if (mode === "line") g.dash = [size * 0.28, size * 0.21];
    output.push(g);
  }
  return output;
}
export function frameChoice(
  base: MapObject,
  raw: ChoiceCamera = fittedCamera,
  coordinates?: "ticks" | "line",
): MapObject {
  const camera = choiceCamera(raw);
  const {x, y, zoom} = camera;
  const mid = {x: base.width / 2, y: base.height / 2};
  const to = {x: mid.x + x * base.width, y: mid.y + y * base.height};
  if (base.type === "koreaMap") return x || y || zoom !== 1 ? moveMap(base, mid, to, zoom) : base;
  const scale = base.scale * zoom;
  const m =
    x || y || zoom !== 1
      ? {
          ...base,
          scale,
          centralMeridian: wrap(base.centralMeridian - (x * base.width) / scale),
          equator: to.y + (base.equator - mid.y) * zoom,
        }
      : base;
  return coordinates ? {...m, graticules: choiceCoordinates(m, coordinates, camera)} : m;
}
