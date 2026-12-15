import {labelBox} from "../../graphics/diagram-label.js";
import {polygon, xy} from "../../graphics/projected.js";
import type {RouteStripMark} from "./types.js";

/** The hub follows the outermost two lanes as routes are inserted, dragged
 * or deleted. Arrow tips sit on a concentric arc. Leave a tangent run at
 * the bend so even the upper and lower approaches finish smoothly. */
export function routeHub(m: RouteStripMark, rows: number[], fs: number) {
  if (!m.hub) return;
  const {label, fill = "#e5e5e5", dy = 0, gap = fs * 0.72, squareStops = true} = m.hub;
  const box = labelBox(label, {x: 0, y: 0}, fs);
  const radius = m.hub.radius ?? Math.max(fs * 1.5, Math.hypot(box.width, box.height) / 2 + fs * 0.22);
  const headLength = m.hub.headLength ?? fs * 0.69;
  const exit = Math.max(
    ...m.rows.map((r) => {
      const s = r.stops.at(-1)!;
      return s.radius ?? (s.label?.text || s.caption?.text ? (m.endRadius ?? fs * 1.08) : 0);
    }),
  );
  const minReach = radius + gap + headLength * 1.65 + exit;
  const reach = Math.max(m.hub.reach ?? fs * 3.7, minReach);
  const mid = (Math.min(...rows) + Math.max(...rows)) / 2;
  const center = {x: m.width + reach, y: mid + dy};
  return {center, label, gap, radius, fill, dy, reach, minReach, squareStops, headLength};
}

export function approach(
  h: NonNullable<ReturnType<typeof routeHub>>,
  width: number,
  y: number,
  wing: number,
  reverse: boolean,
) {
  const near = h.radius + h.gap;
  const angle = Math.atan2(y - h.center.y, Math.max(near + h.headLength * 1.16, h.reach * 0.78));
  const u = {x: Math.cos(angle), y: -Math.sin(angle)};
  const normal = {x: -u.y, y: u.x};
  const at = (d: number, across = 0) => ({
    x: h.center.x - u.x * d + normal.x * across,
    y: h.center.y - u.y * d + normal.y * across,
  });
  const end = at(near + h.headLength);
  const tip = reverse ? end : at(near);
  const base = reverse ? at(near) : end;
  const top = at(reverse ? near : near + h.headLength, -wing / 2);
  const bottom = at(reverse ? near : near + h.headLength, wing / 2);
  const run = end.x - width;
  const control = {x: width + run * 0.5, y};
  const tangent = at(
    near +
      h.headLength +
      Math.min((run * 0.36) / u.x, Math.abs((end.y - y) / (u.y || 1)) * 0.94, Math.hypot(run, end.y - y) * 0.52),
  );
  const path = "M0," + y + "H" + width + "C" + [control, tangent, end].map(xy).join(" ");
  return {path, tip, base, top, bottom, normal, u, head: polygon(tip, top, bottom), reverse};
}
