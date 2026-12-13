import {rippleGeometry} from "../drawing/ripple.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {curvedArrow} from "../graphics/diagram-guides.js";
import {keyLayout} from "./key-geometry.js";
import type {SymbolLegendMark} from "./key-types.js";
import {polygon, polyline} from "../graphics/projected.js";

export function symbolLegend(m: SymbolLegendMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1.26);
  const {rows, indent, separator, separatorAt, leading} = keyLayout(m);
  for (const {entry: e, x, y, lines, symbol, size, mathSize, prefixWidth} of rows) {
    const r = symbol / 2,
      sw = e.strokeWidth ?? m.strokeWidth ?? (e.symbol === "cross" ? r * 0.25 : 1.1);
    const at = (u: number, v: number) => ({x: x + u * r, y: y + v * r});
    const path = (d: string) => p.path(d, sw, e.fill, "black", undefined, e.dash);
    switch (e.symbol) {
      case "dot":
        p.circle(x, y, r, 0, e.fill ?? "black");
        break;
      case "square":
        path(polygon(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)));
        break;
      case "triangle":
        path(polygon(at(0, -1), at(1, 1), at(-1, 1)));
        break;
      case "diamond":
        path(polygon(at(0, -1), at(1, 0), at(0, 1), at(-1, 0)));
        break;
      case "wave":
        path(rippleGeometry(at(-1, 0), at(1, 0), 0, 0, {cycles: 3, amplitude: r * 0.128}).path);
        break;
      case "line":
        path(polyline(at(-1, 0), at(1, 0)));
        break;
      case "arrow":
        p.arrow(at(-1, 0), at(1, 0), sw, r * 0.76, r * 0.55);
        break;
      case "clockwise":
      case "counterclockwise": {
        const sign = e.symbol === "clockwise" ? -1 : 1;
        curvedArrow(p, {id: "", cx: x, cy: y, rx: r}, sign * 12, sign, r * 0.85, 0, sw, 307);
        break;
      }
      case "plus":
        p.line(x - r, y, x + r, y, sw);
        p.line(x, y - r, x, y + r, sw);
        break;
      default: {
        if (e.symbol !== "cross") p.circle(x, y, r, sw, e.fill);
        if (e.symbol === "out") p.circle(x, y, r * 0.335, 0, "black");
        if (e.symbol === "cross" || e.symbol === "into") {
          const d = r * (e.symbol === "cross" ? 1 : 0.6);
          p.line(x - d, y - d, x + d, y + d, sw);
          p.line(x - d, y + d, x + d, y - d, sw);
        }
      }
    }
    if (separator) p.text(x + separatorAt, y, separator, {fontSize: size});
    if (e.prefix) p.text(x + indent, y, e.prefix, {align: "left", fontSize: mathSize}, e, "prefix");
    lines.forEach((line, i) =>
      p.text(x + indent + (i === 0 ? prefixWidth : 0), y + i * leading, line, {align: "left", fontSize: size}, e),
    );
  }
  p.annotate(m.annotations);
  return p.group(m);
}
