import type {WorldMapMark} from "./world-types.js";
import {mapProjection, onGlobe, radial, locationAt, cameraLat, clipRadius} from "./world-projection.js";
import {geographicInk, projected} from "./world-water.js";
import {geoPath} from "d3-geo";

const values = (span: number, interval: number, edge: boolean) => {
  const extent = interval >= 1 ? Math.floor((span - (edge ? 0 : 0.0001)) / interval) : -1;
  if (extent < 0) return [];
  const all = Array.from({length: extent * 2 + 1}, (_, i) => +(interval * (i - extent)).toFixed(5));
  return edge && all[0] === -span ? all.slice(0, -1) : all;
};
const angle = (x: number, positive: string, negative: string) =>
  Math.abs(x) + "°" + (x && Math.abs(x) !== 180 ? (x > 0 ? positive : negative) : "");
const val = <const T>(value: T) => ({value});
export function worldGrid(m: WorldMapMark, key: string) {
  const grid = m.grid;
  if (!grid) return [];
  const xs = values(180, grid.longitude ?? 30, true);
  const ys = values(90, grid.latitude ?? 30, false);
  const project = mapProjection(m).precision(0.12);
  const d = projected(key + "-g" + [grid.longitude, grid.latitude].join(","), () => {
    // Explicit angular samples keep parallels on a constant latitude away
    // from the equator. D3 can then clip each parallel at the antimeridian.
    const coordinates = xs
      .map((lon) => Array.from({length: 19}, (_, i) => [lon, (i - 9) * 9.999999]))
      .concat(ys.map((lat) => Array.from({length: 241}, (_, i) => [-180 + 1.5 * i, lat])));
    return geoPath(project).digits(2)({type: "MultiLineString", coordinates});
  });
  if (!d) return [];
  const marks = [geographicInk(d, grid, "#888888", 0.55)];
  if (!grid.labels) return marks;
  const size = grid.fontSize ?? Math.min((m.fontSize ?? 24) * 0.69, 15);
  const used: {x: number; y: number; w: number}[] = [];
  const place = (lon: number, lat: number, text: string, dx: number, dy: number) => {
    if (!onGlobe(m, lon, lat)) return;
    const [u, v] = project([lon, lat])!;
    const x = u + dx,
      y = v + dy,
      w = size * (0.33 * text.length + 0.12);
    if (!(x > w && x < m.width - w && y > size * 0.6 && y < m.height - size * 0.6)) return;
    if (used.some((p) => Math.abs(p.x - x) < w + p.w + size * 0.25 && Math.abs(p.y - y) < size * 1.25)) return;
    used.push({x, y, w});
    for (const halo of [true, false]) {
      marks.push({
        type: "text",
        encode: {
          update: {
            x: val(x),
            y: val(y),
            text: val(text),
            align: val("center"),
            baseline: val("middle"),
            font: val("kice:math"),
            fontSize: val(size),
            fill: val(grid.stroke ?? "#333333"),
            ...(halo && {stroke: val("white"), strokeWidth: val(size * 0.23), strokeJoin: val("round")}),
          },
        },
      });
    }
  };
  const centre = locationAt(m, m.width / 2, m.height / 2);
  if (radial(m) && Math.abs(cameraLat(m)) > 82) {
    const pole = cameraLat(m) < 0 ? -1 : 1;
    const rad = Math.PI / 180;
    const bound = clipRadius(m)!;
    const disk = m.projection === "orthographic" ? Math.sin(bound * rad) / rad : bound;
    const outer = Math.min(m.height / 2 / (m.stretchY ?? 1), m.width / 2, m.scale * disk);
    const r = Math.max(0, (outer - 2.15 * size) / m.scale);
    const limit = m.projection === "orthographic" ? Math.asin(Math.min(1, r * rad)) / rad : r;
    for (const lat of ys)
      if (90 - pole * lat < limit - size / m.scale) place(m.centralMeridian + 45, lat, angle(lat, "N", "S"), 0, 0);
    for (const lon of xs) place(lon, pole * (90 - limit), angle(lon, "E", "W"), 0, 0);
  } else {
    const row = locationAt(m, m.width / 2, m.height - size * 1.45)?.[1] ?? centre?.[1] ?? 0;
    for (const lat of ys) {
      if (lat === 0 && m.equatorLabel) continue;
      const ref = locationAt(m, 2.3 * size, project([m.centralMeridian, lat])![1]);
      place(ref?.[0] ?? centre?.[0] ?? m.centralMeridian, lat, angle(lat, "N", "S"), 0, 0);
    }
    for (const lon of xs) place(lon, row, angle(lon, "E", "W"), 0, 0);
  }
  return marks;
}
