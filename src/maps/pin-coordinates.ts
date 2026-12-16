import {koreaMetres, koreaDegrees} from "./korea-tm.js";
import {koreaCamera, koreaLayout, type KoreaInset} from "./korea-geography.js";
import type {KoreaMapMark} from "./korea-map.js";
import type {MapObject} from "./map-places.js";
import {mapProjection, onGlobe, locationAt} from "./world-projection.js";

type Pair = [number, number];
const inside = ({x, y, width, height}: KoreaInset, [u, v]: Pair) =>
  u >= x && v >= y && u <= x + width && v <= y + height;

// Use the same inset transforms as the SGIS polygons for both directions.
// Moving an inset or changing its padding reprojects its observations too.
function pinView(m: KoreaMapMark) {
  return m.insets?.length ? koreaLayout(m) : {...koreaCamera(m), insetViews: []};
}
export function koreaProjector(m: KoreaMapMark) {
  const {transform, insetViews} = pinView(m);
  return (ll: Pair): Pair => {
    const v = koreaMetres(...ll);
    for (const {frame, project} of insetViews) {
      const q = project(v)!;
      if (inside(frame, q)) return q;
    }
    return transform(v)!;
  };
}
export function koreaLocation(m: KoreaMapMark, x: number, y: number) {
  const {transform, insetViews} = pinView(m);
  const f = insetViews.find((q) => inside(q.frame, [x, y]))?.project ?? transform;
  const metres = f.invert([x, y]);
  return metres ? koreaDegrees(...metres) : undefined;
}
export function pinLocation(m: MapObject, x: number, y: number) {
  return m.type === "koreaMap" ? koreaLocation(m, x, y) : locationAt(m, x, y);
}
export function pinProjector(m: MapObject) {
  if (m.type === "koreaMap") return koreaProjector(m);
  const project = mapProjection(m);
  return (ll: Pair): Pair => (onGlobe(m, ...ll) ? project(ll)! : [NaN, NaN]);
}
