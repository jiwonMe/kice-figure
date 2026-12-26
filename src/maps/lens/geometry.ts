import { t as tr } from "../../i18n/index.js";
import type {KoreaMapMark} from "../korea-map.js";
import {koreaLayout} from "../korea-geography.js";
import {koreaMetres, koreaDegrees} from "../korea-tm.js";
import type {MapLens} from "./model.js";

type Circle = {x: number; y: number; radius: number};
export function lensSource(m: KoreaMapMark, q: MapLens) {
  const [east, north] = koreaMetres(q.lon, q.lat);
  if (!Number.isFinite(east + north)) throw new RangeError(tr('한국 지도 확대도의 경위도가 투영 범위 밖입니다.'));
  const pair: [number, number] = [east, north];
  const g = koreaLayout(m);
  const inset = g.insetViews.find(({frame: f, project}) => {
    const [x, y] = project(pair)!;
    return x >= f.x && x <= f.x + f.width && y >= f.y && y <= f.y + f.height;
  });
  const projection = inset?.project ?? g.transform;
  const [x, y] = projection(pair)!;
  const visible = Number.isFinite(x + y) && x >= 0 && x <= m.width && y >= 0 && y <= m.height;
  return {x, y, radius: q.radius / q.zoom, visible, east, north, projection};
}

/** Use the same projected plane as the chosen inset. This is also used for
 * pan gestures after crossing a small island's inset border. */
export function locationAtSource(s: ReturnType<typeof lensSource>, x: number, y: number) {
  const pair = s.projection.invert([x, y]);
  const ll = pair && koreaDegrees(...pair);
  if (ll && Number.isFinite(ll[0] + ll[1])) return {lon: +ll[0].toFixed(8), lat: +ll[1].toFixed(8)};
}

export function lensLinks(a: Circle, b: Circle, style: MapLens["links"] = "tangent") {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy);
  if (style === "none" || d <= a.radius + b.radius) return [];
  const x = dx / d,
    y = dy / d;
  if (style === "center")
    return [{x: a.x + x * a.radius, y: a.y + y * a.radius, x2: b.x - x * b.radius, y2: b.y - y * b.radius}];
  // Both radii at the contact points are perpendicular to the common tangent.
  const c = (a.radius - b.radius) / d;
  const t = Math.sqrt(1 - c * c);
  return [-t, t].map((k) => {
    const u = c * x - k * y,
      v = c * y + k * x;
    return {x: a.x + u * a.radius, y: a.y + v * a.radius, x2: b.x + u * b.radius, y2: b.y + v * b.radius};
  });
}
export function lensMap(m: KoreaMapMark, q: MapLens): KoreaMapMark {
  const s = lensSource(m, q),
    r = q.radius,
    k = q.zoom;
  const {name, lenses, districtView, frameWidth, insets, scaleBar, ...base} = m;
  const classes = m.classes && {...m.classes, legend: undefined};
  const regions = m.regions?.map((row) => {
    if (q.labels === false)
      return {id: row.id, category: row.category, fill: row.fill, pattern: row.pattern, value: row.value};
    const hub = row.leaderHub;
    if (!hub) return row;
    return {...row, leaderHub: {...hub, x: r + (hub.x - s.x) * k, y: r + (hub.y - s.y) * k}};
  });
  return {
    ...base,
    x: 0,
    y: 0,
    width: 2 * r,
    height: 2 * r,
    regions,
    classes,
    categories: m.categories && {...m.categories, legend: undefined},
    windStyle: m.windStyle && {...m.windStyle, legend: undefined},
    pieStyle: m.pieStyle && {...m.pieStyle, legend: undefined},
    pinScale: m.pinScale && {...m.pinScale, legend: undefined},
    view: {
      east: s.east,
      north: s.north,
      km: (2 * r) / (1000 * s.projection.scale() * k),
      rotation: s.projection.angle(),
    },
  };
}
export function lensAt(m: KoreaMapMark, p: {x: number; y: number}) {
  const lenses = m.lenses ?? [];
  for (let i = lenses.length - 1; i >= 0; i--) {
    const q = lenses[i];
    if (Math.hypot(q.x - p.x, q.y - p.y) <= q.radius) return i;
  }
  return -1;
}
/** Map-frame coordinates under a pointer, including a circular detail. */
export function lensPosition(m: KoreaMapMark, p: {x: number; y: number}) {
  const q = m.lenses?.[lensAt(m, p)];
  if (!q) return p;
  const s = lensSource(m, q);
  return {x: s.x + (p.x - q.x) / q.zoom, y: s.y + (p.y - q.y) / q.zoom};
}
