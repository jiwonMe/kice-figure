import {gridGuides, setGridGuides, coordinateGrid} from "./coordinate-grid.js";
import {graticuleLayout} from "./graticule-layout.js";
import {locationAt} from "./world-projection.js";
import type {WorldMapMark, Graticule} from "./world-types.js";

type Point = {x: number; y: number};
const rounded = (v: number) => Math.round(1000 * v) / 1000;
const arc = (a: number, b: number) => (b - a + 360) % 360;
const wrap = (n: number) => rounded(n > 180 ? n - 360 : n < -180 ? n + 360 : n);
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
/** Trim the currently visible arc, then store real degree limits. Moving
 * the camera later never stretches the endpoints across a new view. */
export function localGraticuleRange(m: WorldMapMark, g: Graticule): Graticule["range"] {
  if (coordinateGrid(m)) return;
  const rows = graticuleLayout({...m, graticules: [0.14, 0.5, 0.86].map((along) => ({...g, range: undefined, along}))});
  const [a, center, b] = rows.map(({origin}) => locationAt(m, origin.x, origin.y));
  if (!a || !b || !center) return;
  const pair: [number, number] =
    g.axis === "lon"
      ? [Math.min(a[1], b[1]), Math.max(a[1], b[1])]
      : arc(a[0], center[0]) <= arc(a[0], b[0])
        ? [a[0], b[0]]
        : [b[0], a[0]];
  if (rounded(pair[0]) !== rounded(pair[1])) return [rounded(pair[0]), rounded(pair[1])];
}
/** Keep a short segment from flipping to its geographic complement if a
 * handle is dragged beyond the other endpoint. */
function dragEnd(g: Graticule, index: 0 | 1, delta: number, step: number): Graticule {
  if (!g.range) return g;
  const [a, b] = g.range;
  const lat = g.axis === "lat";
  const end = lat && b < a ? b + 360 : b;
  const old = index ? end : a;
  const v = step * Math.round((old + delta) / step);
  const n = lat
    ? index
      ? clamp(v, a + 0.001, a + 359.999)
      : clamp(v, end - 359.999, end - 0.001)
    : clamp(
        a <= b === (index === 0) ? Math.min(v, g.range[1 - index] - 0.001) : Math.max(v, g.range[1 - index] + 0.001),
        -90,
        90,
      );
  const value = lat ? wrap(n) : rounded(n);
  if (value === g.range[1 - index]) return g;
  return {...g, range: index ? [a, value] : [value, b]};
}
export function shiftGraticule(
  m: WorldMapMark,
  i: number,
  part: "graticule" | "graticuleLabel" | "graticuleAngle" | "graticuleFrom" | "graticuleTo",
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
    if (part === "graticuleFrom" || part === "graticuleTo") {
      const delta = lat ? wrap(end[0] - start[0]) : end[1] - start[1];
      rows[i] = dragEnd(g, part === "graticuleFrom" ? 0 : 1, delta, step);
      return setGridGuides(m, rows);
    }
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
