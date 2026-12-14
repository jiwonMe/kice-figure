import type {DiagramPainter} from "../graphics/diagram.js";
import {symbolLegend} from "../diagrams/key.js";
import {radialDiagram} from "../charts/radial.js";
import type {MapPin} from "./world-types.js";
import {pieKey, pieLayout} from "./pie-geometry.js";
import type {PieStyle} from "./pin-pie.js";

export function paintPie(s: PieStyle, pin: MapPin, x: number, y: number, wires: DiagramPainter, boxes: DiagramPainter) {
  const p = pin.pie;
  if (!p) return;
  const {mark, sw, center, radius} = pieLayout(s, p, x, y);
  const r = pin.symbol === "none" || pin.area ? 0 : (pin.radius ?? 5);
  const d = Math.hypot(p.dx, p.dy);
  if (d > radius + r) {
    const u = p.dx / d,
      v = p.dy / d;
    wires.line(x + u * r, y + v * r, center.x - u * radius, center.y - v * radius, sw);
  }
  // White underlay protects the hole from coastline and other leaders.
  boxes.circle(center.x, center.y, radius, 0, "white");
  boxes.marks.push(radialDiagram(mark));
}
export function pieLegendMarks(style?: PieStyle) {
  const key = pieKey(style);
  return key ? [symbolLegend(key.mark)] : [];
}
