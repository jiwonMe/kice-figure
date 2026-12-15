import type {GeoProjection} from "d3-geo";
import type {Mark} from "vega";
import type {MapObject} from "../map-places.js";
import {MapPatterns} from "../map-patterns.js";
import {zoneFill, zonePath, zoneWidth} from "./path.js";

const val = <const T>(value: T) => ({value});

/** Preserve layer order. Adjacent regions on land share the same high
 * resolution clip. An empty land path means a view of open water. */
export function zoneMarks(m: MapObject, land?: string, projection?: GeoProjection): Mark[] {
  const marks: Mark[] = [];
  let clipped: Mark[] | undefined;
  for (const z of m.zones ?? []) {
    const mask = z.clip !== "none" && land !== undefined;
    if (mask && !land) continue;
    const d = zonePath(m, z, projection)?.d;
    if (!d) continue;
    if (!mask) clipped = undefined;
    else if (!clipped) {
      clipped = [];
      marks.push({type: "group", clip: {path: {signal: JSON.stringify(land)}}, marks: clipped});
    }
    const dest = clipped ?? marks;
    const path = val(d);
    // Nested strokes create a smooth print-safe fade without a bitmap or
    // SVG filters. Compensate for the opacity of all wider layers below it.
    const opacity = z.fillOpacity ?? 1;
    let alpha = 0;
    if (z.feather && opacity) {
      const layers = Math.min(24, Math.max(6, Math.ceil(z.feather * 1.25)));
      for (let i = layers; i > 0; i--) {
        const t = i / (layers + 1),
          target = opacity * (1 - t * t * (3 - 2 * t));
        dest.push({
          type: "path",
          encode: {
            update: {
              path,
              // With translucent ink, cover the whole interior in every
              // pass. One path opacity composites its fill and stroke once.
              fill: val(opacity === 1 ? "transparent" : zoneFill(z)),
              stroke: val(zoneFill(z)),
              strokeJoin: val("round"),
              strokeWidth: val(2 * z.feather * t),
              [opacity === 1 ? "strokeOpacity" : "opacity"]: val((target - alpha) / (1 - alpha)),
            },
          },
        });
        alpha = target;
      }
    }
    const body = opacity === 1 ? 1 : (opacity - alpha) / (1 - alpha);
    dest.push({
      type: "path",
      encode: {update: {path, fill: val(zoneFill(z)), ...(body !== 1 && {opacity: val(body)})}},
    });
    if (z.pattern) {
      const patterns = new MapPatterns();
      patterns.add(d, z.pattern);
      dest.push(...patterns.marks());
    }
    const width = zoneWidth(z);
    if (width > 0)
      dest.push({
        type: "path",
        encode: {
          update: {
            path,
            fill: val("transparent"),
            stroke: val(z.stroke ?? "#222222"),
            strokeWidth: val(width),
            strokeJoin: val("round"),
            ...(z.dash && {strokeDash: val(z.dash)}),
          },
        },
      });
  }
  return marks;
}
