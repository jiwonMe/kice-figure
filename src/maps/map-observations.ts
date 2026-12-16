import type {GeoProjection} from "d3-geo";
import type {Mark} from "vega";
import type {MapObject} from "./map-places.js";
import type {MapCards} from "./map-cards.js";
import {mapProjection, onGlobe} from "./world-projection.js";
import {koreaProjector} from "./pin-coordinates.js";
import {routeMarks} from "./map-routes.js";
import {pinMarks} from "./map-symbols.js";
import {scaledPin} from "./pin-scale.js";

/** Ground coordinates move with the map. Captions, symbols and route
 * strokes retain their printed size. Both the editor and export use this
 * pass, including the ordering of areas below administrative boundaries. */
export function mapObservations(m: MapObject, world?: GeoProjection) {
  const size = m.fontSize ?? (m.type === "koreaMap" ? 18 : 24);
  const ink = m.stroke ?? "#111111";
  const projection = world ?? (m.type === "worldMap" && m.pins?.length ? mapProjection(m) : undefined);
  const project = m.type === "koreaMap" && m.pins?.length ? koreaProjector(m) : projection;
  const visible = (m.pins ?? []).flatMap((pin) => {
    if (m.type === "worldMap" && !onGlobe(m, pin.lon, pin.lat)) return [];
    const [x, y] = project!([pin.lon, pin.lat])!;
    return x >= 0 && y >= 0 && x <= m.width && y <= m.height ? [{pin: scaledPin(m, pin), x, y}] : [];
  });
  return {
    underlays: visible.flatMap(({pin, x, y}) =>
      pin.area?.underlay ? pinMarks(pin, x, y, size, ink, "area") : [],
    ),
    marks(cards: MapCards): Mark[] {
      const marks = (m.routes ?? []).flatMap((route) => routeMarks(m, projection, route));
      for (const {pin, x, y} of visible) {
        marks.push(...pinMarks(pin, x, y, size, ink, pin.area?.underlay ? "caption" : "all"));
        cards.add(pin, x, y, size);
      }
      return marks;
    },
  };
}
