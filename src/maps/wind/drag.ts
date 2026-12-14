import {radialPoint} from "../../charts/radial-geometry.js";
import type {MapObject} from "../map-places.js";
import type {MapTarget} from "../map-drag.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {pinIndex} from "../map-labels.js";
import {windAxis} from "./geometry.js";
import {windZero} from "./model.js";
import {changeWind, setWindValue, styleWind} from "./edit.js";
export type WindPart = "wind" | "windValue" | "windRadius" | "windZero" | "windKey";
export const windTarget = (part: string) => part.startsWith("wind") && part !== "windKey";
export const sizeAngle = 146.25,
  zeroAngle = 326.25;
const round = (n: number) => +n.toFixed(3);
export function dragWind(
  m: MapObject,
  hit: MapTarget,
  a: Point,
  b: Point,
  ids: string[],
  shift: boolean,
  alt: boolean,
): MapObject {
  const s = m.windStyle;
  if (!s) return m;
  const {part, id, tip} = hit;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const move = (x = 0, y = 0) => ({
    x: round(x + (shift && Math.abs(dx) < Math.abs(dy) ? 0 : dx)),
    y: round(y + (shift && Math.abs(dx) >= Math.abs(dy) ? 0 : dy)),
  });
  if (part === "windKey" && s.legend) return styleWind(m, {legend: {...s.legend, ...move(s.legend.x, s.legend.y)}});
  const rose = m.pins?.[pinIndex(id)]?.windRose;
  if (!rose) return m;
  const selected = ids.includes(id) ? ids : [id];
  const distance = (angle: number) => {
    const v = radialPoint(1, angle);
    return dx * v.x + dy * v.y;
  };
  const snap = (n: number) => (shift ? Math.round(n) : +n.toFixed(1));
  const r = rose.radius ?? s.radius;
  if (part === "windRadius") {
    const dr = distance(sizeAngle);
    if (alt)
      return styleWind(
        {...m, pins: m.pins?.map((p) => (p.windRose ? {...p, windRose: {...p.windRose, radius: undefined}} : p))},
        {radius: Math.max(3, snap(r + dr))},
      );
    return changeWind(m, selected, (p) => ({...p, radius: Math.max(3, snap((p.radius ?? s.radius) + dr))}));
  }
  if (part === "windZero")
    return styleWind(m, {
      zero: round(
        Math.min(
          0.8,
          Math.max(
            0,
            shift
              ? Math.round((windZero(s) + distance(zeroAngle) / r) * 20) / 20
              : windZero(s) + distance(zeroAngle) / r,
          ),
        ),
      ),
    });
  if (part === "windValue" && tip != null && rose.values[tip] != null) {
    const fraction = tip / rose.values.length;
    const increment = distance(fraction * 360) / windAxis(s, r).px;
    return changeWind(m, selected, (p) => {
      const i = fraction * p.values.length;
      return Number.isInteger(i) ? setWindValue(p, i, snap(p.values[i] + increment), alt) : p;
    });
  }
  if (part === "wind")
    return changeWind(m, selected, (p) => {
      const q = alt ? {x: 0, y: 0} : move(p.dx, p.dy);
      return {...p, dx: q.x, dy: q.y};
    });
  return m;
}
