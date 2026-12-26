import { t as tr } from "../i18n/index.js";
import type {CoordinateGrid, Graticule, WorldMapMark} from "./world-types.js";
const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
const rounded = (n: number) => +n.toFixed(7);
export function coordinateGrid(m: WorldMapMark) {
  return m.coordinateGrid?.hidden ? undefined : m.coordinateGrid;
}

export function coordinateView(m: WorldMapMark) {
  const g = coordinateGrid(m);
  const zoom = Math.min(32, Math.max(1, g?.zoom ?? 1));
  const lon = clamp(g?.centerLon ?? 0, 180 - 180 / zoom);
  const lat = clamp(g?.centerLat ?? 0, 90 - 90 / zoom);
  const k = (m.width * zoom) / 360,
    h = (m.height * zoom) / 180;
  return {zoom, lon, lat, k, h, x: m.width / 2 - k * lon, y: m.height / 2 + h * lat};
}
type Point = {x: number; y: number};
export function gridCamera(m: WorldMapMark, zoom: number, centerLon: number, centerLat: number): WorldMapMark {
  const next = {...m.coordinateGrid, zoom, centerLon, centerLat};
  const p = coordinateView({...m, coordinateGrid: next});
  return {...m, coordinateGrid: {...next, zoom: rounded(p.zoom), centerLon: rounded(p.lon), centerLat: rounded(p.lat)}};
}
export function panCoordinateGrid(m: WorldMapMark, at: Point, to: Point, factor: number) {
  const p = coordinateView(m);
  const zoom = Math.max(1, Math.min(32, p.zoom * factor));
  const f = p.zoom / zoom;
  return gridCamera(
    m,
    zoom,
    (at.x - p.x - (to.x - m.width / 2) * f) / p.k,
    (p.y - at.y + (to.y - m.height / 2) * f) / p.h,
  );
}
export function fitCoordinates(m: WorldMapMark, points: number[][]) {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.max(...ys),
    bottom = Math.min(...ys);
  const k = Math.min(360 / Math.max(1, right - left), 180 / Math.max(1, top - bottom));
  return gridCamera(m, points.length > 1 ? k / 1.32 : 4, (left + right) / 2, (top + bottom) / 2);
}
export function gridRows(g: CoordinateGrid): Graticule[] {
  const rows: Graticule[] = [];
  for (const axis of ["lat", "lon"] as const) {
    const lat = axis === "lat";
    const interval = lat ? (g.latitude ?? 30) : (g.longitude ?? 60);
    if (interval < 5 || !isFinite(interval)) throw RangeError(tr('좌표망 간격은 5° 이상으로 설정하세요.'));
    const limit = lat ? 90 : 180;
    const degrees = new Set([-limit, limit, 0]);
    for (let n = interval; n < limit - 1e-5; n += interval) {
      degrees.add(rounded(n));
      degrees.add(-rounded(n));
    }
    for (const n of [...degrees].sort((a, b) => a - b)) {
      const old = g.lines?.find((t) => t.axis === axis && t.degrees === n);
      rows.push(old ?? {axis, degrees: n});
    }
  }
  return rows;
}
export function gridGuides(m: WorldMapMark): Graticule[] {
  const c = coordinateGrid(m);
  return c ? gridRows(c) : (m.graticules ?? []);
}
export function setGridGuides(m: WorldMapMark, lines: Graticule[]): WorldMapMark {
  const c = coordinateGrid(m);
  return c ? {...m, coordinateGrid: {...c, lines}} : {...m, graticules: lines.length ? lines : undefined};
}
export function configureGrid(m: WorldMapMark, options: Partial<CoordinateGrid> = {}): WorldMapMark {
  const c = {...m.coordinateGrid, ...options};
  return {...m, coordinateGrid: {...c, lines: gridRows(c)}};
}
export function switchGrid(m: WorldMapMark, visible: boolean): WorldMapMark {
  if (!visible) return m.coordinateGrid ? {...m, coordinateGrid: {...m.coordinateGrid, hidden: true}} : m;
  return configureGrid(m, {hidden: false});
}
