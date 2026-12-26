import { t } from "../i18n/index.js";
import type {LineString, MultiLineString, MultiPolygon, Position} from "geojson";
import {geoPath} from "d3-geo";
import data from "./data/peninsula.json" with {type: "json"};
import {decodeLine} from "./atlas-code.js";
import {koreaMetres} from "./korea-tm.js";

export const northAttribution = "Natural Earth 1:10m v5.1.2 · 한반도 북부와 주변국을 남부 행정 경계에 맞춘 개략도";
const unpack = (path: string): Position[] => decodeLine(path).map(([lon, lat]) => koreaMetres(lon, lat));
let neighbors: MultiLineString | undefined, borders: MultiLineString | undefined;
export function neighboringLines(scope: "adjacent" | "all") {
  borders ??= {type: "MultiLineString", coordinates: data.adjacent.map(unpack)};
  if (scope === "adjacent") return borders;
  return (neighbors ??= {type: "MultiLineString", coordinates: [...borders.coordinates, ...data.context.map(unpack)]});
}

function nearest(ring: Position[], end: Position) {
  let best = -1,
    min = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const d = (ring[i][0] - end[0]) ** 2 + (ring[i][1] - end[1]) ** 2;
    if (d < min) {
      min = d;
      best = i;
    }
  }
  // Fail visibly if a future source release changes the common endpoints.
  if (best < 0 || min > 2500 ** 2) throw Error(t('한반도의 경계 접점을 찾지 못했습니다. 지도 범위를 확인하세요.'));
  return best;
}
const path = geoPath();
function build(south: MultiPolygon) {
  const areas = south.coordinates.map((coordinates) => path.area({type: "Polygon", coordinates}));
  const body = areas.indexOf(Math.max(...areas));
  const [outer, ...holes] = south.coordinates[body];
  const ring = outer.slice(0, -1);
  const northArc = unpack(data.coast);
  const w = nearest(ring, northArc[0]),
    e = nearest(ring, northArc.at(-1)!);
  // One shared arc is used for clipping and for the optional dividing line.
  // The two surveys' end points are ~0.4 and ~1 km apart. Anchor both
  // northern ends to the actual SGIS vertices instead of layering two maps.
  northArc[0] = ring[w];
  northArc[northArc.length - 1] = ring[e];
  const walk = (a: number, b: number) => (a < b ? ring.slice(a, b + 1) : ring.slice(a).concat(ring.slice(0, b + 1)));
  const a = walk(e, w),
    b = walk(w, e).reverse();
  const [southern, shared] = a.length > b.length ? [a, b] : [b, a];
  const islands = data.islands.map((code) => [unpack(code)]);
  const north: MultiPolygon = {type: "MultiPolygon", coordinates: [[northArc.concat(shared.slice(1))], ...islands]};
  const line: LineString = {type: "LineString", coordinates: shared};
  const whole: MultiPolygon = {
    type: "MultiPolygon",
    coordinates: [
      [northArc.concat(southern.slice(1)), ...holes],
      ...south.coordinates.filter((_, i) => i !== body),
      ...islands,
    ],
  };
  return {north, line, whole};
}
const cache = new WeakMap<MultiPolygon, ReturnType<typeof build>>();
export function peninsulaLand(south: MultiPolygon) {
  let q = cache.get(south);
  if (!q) {
    q = build(south);
    cache.set(south, q);
  }
  return q;
}
