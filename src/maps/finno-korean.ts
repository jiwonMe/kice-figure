import source from "../../examples/illustrations/finno-korean.figure.json" with {type: "json"};
import type {FigureSpec} from "../types.js";
import {scaleMap} from "./map-size.js";
import type {WorldMapMark} from "./world-types.js";

/** A fictional teaching example. Never enter this into the exam inventory.
 * The artboard and the draggable map share the exact same geography. */
export function finnoKoreanSource() {
  const {$schema, ...figure} = source;
  return structuredClone(figure) as FigureSpec;
}
export function finnoKoreanMap(cx: number, cy: number, unit = 1) {
  const m = source.marks[0] as WorldMapMark;
  const map = scaleMap(m, (unit * 309) / m.height);
  map.x = cx - map.width / 2;
  map.y = cy - map.height / 2;
  return map;
}
