import {gridGuides, setGridGuides, coordinateGrid} from "./coordinate-grid.js";
import {graticuleLayout} from "./graticule-layout.js";
import {locationAt} from "./world-projection.js";
import type {WorldMapMark, Graticule} from "./world-types.js";

type Point = {x: number; y: number};
const rounded = (v: number) => Math.round(1000 * v) / 1000;
export function shiftGraticule(
  m: WorldMapMark,
  i: number,
  part: "graticule" | "graticuleLabel" | "graticuleAngle",
  a: Point,
  b: Point,
  shift: boolean,
  precise: boolean,
) {
  if (part === "graticule" && coordinateGrid(m)) return m;
  const rows = gridGuides(m).slice();
  const g = rows?.[i];
  if (!rows || !g) return m;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  if (part === "graticuleAngle") {
    const q = graticuleLayout(m).find((t) => t.i === i);
    if (!q || Math.hypot(b.x - q.label.x, b.y - q.label.y) < 1e-6) return m;
    const rad = (p: Point) => Math.atan2(p.y - q.label.y, p.x - q.label.x);
    const step = shift ? 15 : precise ? 0.1 : 1;
    const turned = q.label.angle + ((rad(b) - rad(a)) * 180) / Math.PI;
    const raw = Math.round(turned / step) * step;
    const labelAngle = rounded((((raw % 360) + 540) % 360) - 180);
    rows[i] = {...g, labelAngle};
  } else if (part === "graticuleLabel") {
    const x = !shift || Math.abs(dx) >= Math.abs(dy);
    const y = !shift || !x;
    rows[i] = {...g, dx: rounded((g.dx ?? 0) + (x ? dx : 0)), dy: rounded((g.dy ?? 0) + (y ? dy : 0))};
  } else {
    const start = locationAt(m, a.x, a.y),
      end = locationAt(m, b.x, b.y);
    if (!start || !end) return m;
    const lat = g.axis === "lat",
      k = lat ? 1 : 0;
    const step = precise ? 0.01 : shift ? 5 : 1;
    const raw = g.degrees + end[k] - start[k];
    const snapped = rounded(step * Math.round(raw / step));
    const degrees = lat
      ? Math.max(-90, Math.min(90, snapped))
      : rounded(snapped > 180 ? snapped - 360 : snapped < -180 ? snapped + 360 : snapped);
    if (degrees === g.degrees) return m;
    rows[i] = {...g, degrees};
  }
  return setGridGuides(m, rows);
}
export function presetGraticules(m: WorldMapMark, which: "tropics" | "ticks" | "lat" | "lon"): Graticule[] {
  const central = locationAt(m, m.width / 2, m.height / 2);
  const size = m.fontSize ?? 24;
  if (which === "tropics")
    return [
      {axis: "lat", degrees: 23.5, label: "북회귀선", along: 0.25, dash: [size * 0.28, size * 0.14]},
      {axis: "lat", degrees: 0, mode: "both", edge: "start"},
      {axis: "lat", degrees: -23.5, label: "남회귀선", along: 0.72, dash: [size * 0.28, size * 0.14]},
    ];
  if (which === "ticks")
    return [30, 0, -30].map((degrees) => ({
      axis: "lat",
      degrees,
      mode: "ticks",
      edge: "end",
      twin: true,
      outside: true,
    }));
  return [{axis: which, degrees: Math.round(central?.[which === "lon" ? 0 : 1] ?? 0), mode: "ticks", edge: "start"}];
}
