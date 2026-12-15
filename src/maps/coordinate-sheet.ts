import type {GroupMark, Mark} from "vega";
import type {WorldMapMark, CoordinateGrid} from "./world-types.js";
import {pinLegendMarks} from "./pin-legend.js";
import {scaledPin} from "./pin-scale.js";
import {pinMarks} from "./map-symbols.js";
import {MapCards} from "./map-cards.js";
import {mapProjection} from "./world-projection.js";
import {drawnBoundaries, hasDrawnBoundary} from "./boundaries/drawn.js";
import {zoneMarks} from "./zones/paint.js";
import {routeMarks} from "./map-routes.js";
import {graticuleMarks} from "./graticules.js";
const val = <const T>(value: T) => ({value});

/** A blank coordinate figure uses the same source sites, routes, symbol
 * sizes, labels and cards. No atlas marks or region answers enter the SVG. */
export function coordinateSheet(m: WorldMapMark, c: CoordinateGrid): GroupMark {
  const {width, height} = m;
  const projection = mapProjection(m);
  const cards = new MapCards(m);
  const ink = m.stroke ?? "#111111",
    fs = m.fontSize ?? 24;
  const grid = graticuleMarks(m);
  const frame = {width: val(width), height: val(height)};
  const marks: Mark[] = [
    {
      type: "rect",
      encode: {
        update: {
          ...frame,
          fill: val(c.fill ?? "white"),
          stroke: val(c.stroke ?? "#111111"),
          strokeWidth: val(m.frame === false ? 0 : (c.strokeWidth ?? 0.85) * 1.22),
        },
      },
    },
    ...(m.zones?.length || hasDrawnBoundary(m)
      ? [
          {
            type: "group" as const,
            clip: true,
            encode: {update: frame},
            marks: [...zoneMarks(m, undefined, projection), ...drawnBoundaries(m, undefined, projection)],
          },
        ]
      : []),
    ...grid.lines,
    ...grid.labels,
  ];
  const routes: Mark[] = [];
  for (const route of m.routes ?? []) routes.push(...routeMarks(m, projection, route));
  if (routes.length) marks.push({type: "group", clip: true, encode: {update: frame}, marks: routes});
  for (const site of m.pins ?? []) {
    const [x, y] = projection([site.lon, site.lat])!;
    if (!Number.isFinite(x + y) || x < -1e-6 || x > width + 1e-6 || y < -1e-6 || y > height + 1e-6) continue;
    const pin = scaledPin(m, site);
    marks.push(...pinMarks(pin, x, y, fs, ink));
    cards.add(pin, x, y, fs);
  }
  marks.push(...pinLegendMarks(m), ...cards.marks);
  return {
    type: "group",
    ...(m.name && {name: m.name}),
    clip: false,
    encode: {update: {...frame, x: val(m.x), y: val(m.y)}},
    marks,
  };
}
