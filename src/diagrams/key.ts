import {capitalGlyph} from "../graphics/capital.js";
import {drawTrack, trackWidth} from "../graphics/route-stroke.js";
import {curveRuler} from "../graphics/curve-ruler.js";
import {documentShape} from "./document-shape.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {rippleGeometry} from "../drawing/ripple.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {curvedArrow} from "../graphics/diagram-guides.js";
import {keyLayout} from "./key-geometry.js";
import type {SymbolLegendMark} from "./key-types.js";
import {polygon, polyline} from "../graphics/projected.js";

export function symbolLegend(m: SymbolLegendMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 1.26);
  const {rows, indent, separator, separatorAt, leading, box, title, fs} = keyLayout(m);
  if (m.frame)
    p.rect(box.x, box.y, box.width, box.height, m.frame.strokeWidth ?? m.strokeWidth ?? 1, m.frame.fill ?? "white");
  if (title && m.frame?.titleOnBorder) {
    const h = (m.frame.strokeWidth ?? m.strokeWidth ?? 1) + 0.4;
    p.rect(title.x - title.width / 2, title.y - h / 2, title.width, h, 0, m.frame.fill ?? "white");
  }
  if (title && m.title) p.text(title.x, title.y, m.title, {fontSize: fs}, m, "title");
  for (const {entry: e, x, y, lines, symbol, symbolHeight, size, mathSize, prefixWidth} of rows) {
    const r = symbol / 2,
      sw = e.strokeWidth ?? m.strokeWidth ?? (e.symbol === "cross" ? r * 0.25 : e.track ? trackWidth(e) : 1.1);
    const at = (u: number, v: number) => ({x: x + u * r, y: y + v * r});
    const path = (d: string) => p.path(d, sw, e.fill, e.stroke ?? "black", undefined, e.dash);
    const track = (a: ReturnType<typeof at>, b: ReturnType<typeof at>) => {
      const line = curveRuler([a, b]);
      drawTrack(p, line.d, [line], e, sw, e.stroke ?? "black", e.dash);
    };
    switch (e.symbol) {
      case "letters":
        p.text(x, y, e.letters ?? "A∼F", {fontSize: mathSize, fill: e.stroke}, e, "letters");
        break;
      case "document":
        path(documentShape(x, y, symbol, symbolHeight).d);
        break;
      case "choiceArrows": {
        const dy = symbolHeight * 0.26;
        for (const sign of [-1, 1]) {
          const v = y + sign * dy;
          p.arrow(
            {x: x - r, y: v},
            {x: x + r, y: v},
            sw,
            r * 0.52,
            symbolHeight * 0.36,
            false,
            e.stroke,
            sign < 0 ? undefined : (e.dash ?? [size * 0.3, size * 0.15]),
          );
        }
        break;
      }
      case "sequence": {
        const radius = symbolHeight / 2;
        for (const k of ["firstBadge", "lastBadge"] as const) {
          const first = k === "firstBadge";
          const u = x + (first ? -1 : 1) * (r - radius);
          const label = e[k] ?? (first ? "1" : "4");
          p.circle(u, y, radius, 0, e.fill ?? "#111111");
          p.text(
            u,
            y,
            label,
            {fontSize: radius * (label.length > 1 ? 1.16 : 1.53), font: "kice:gothic", fill: e.stroke ?? "white"},
            e,
            k,
          );
        }
        p.text(x, y, "∼", {fontSize: radius * 1.54, font: "kice:math"});
        break;
      }
      case "capital":
        p.marks.push(...capitalGlyph(x, y, r, {...e, strokeWidth: e.strokeWidth ?? m.strokeWidth}));
        break;
      case "dot":
        p.circle(x, y, r, 0, e.fill ?? "black");
        break;
      case "region":
      case "swatch": {
        const u = (a: number, b: number) => x + a * r + "," + (y + (b * symbolHeight) / 2);
        const d =
          e.symbol === "region"
            ? "M" +
              u(-0.97, 0.38) +
              "C" +
              u(-1.16, -0.09) +
              " " +
              u(-0.18, -0.68) +
              " " +
              u(0.27, -0.9) +
              "S" +
              u(1.25, -0.62) +
              " " +
              u(0.88, -0.13) +
              "S" +
              u(-0.13, 0.53) +
              " " +
              u(-0.35, 0.78) +
              "S" +
              u(-0.84, 1.07) +
              " " +
              u(-0.97, 0.38) +
              "Z"
            : polygon(
                {x: x - r, y: y - symbolHeight / 2},
                {x: x + r, y: y - symbolHeight / 2},
                {x: x + r, y: y + symbolHeight / 2},
                {x: x - r, y: y + symbolHeight / 2},
              );
        p.path(
          d,
          sw,
          e.fill ?? (e.symbol === "region" ? "#b3b3b3" : undefined),
          e.stroke ?? "black",
          undefined,
          e.dash,
          undefined,
          {fillOpacity: e.fillOpacity},
        );
        if (e.pattern) inkPattern(p, d, e.pattern, {x, y}, Math.hypot(r, symbolHeight / 2));
        break;
      }
      case "star": {
        const vertices = Array.from({length: 10}, (_, i) => {
          const angle = (i * Math.PI) / 5 - Math.PI / 2,
            k = i % 2 ? 0.425 : 1;
          return at(k * Math.cos(angle), k * Math.sin(angle));
        });
        path(polygon(...vertices));
        break;
      }
      case "square":
        path(polygon(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)));
        break;
      case "triangle":
        path(polygon(at(0, -1), at(1, 1), at(-1, 1)));
        break;
      case "diamond":
        path(polygon({x, y: y - symbolHeight / 2}, at(1, 0), {x, y: y + symbolHeight / 2}, at(-1, 0)));
        break;
      case "wave":
        path(rippleGeometry(at(-1, 0), at(1, 0), 0, 0, {cycles: 3, amplitude: r * 0.128}).path);
        break;
      case "line":
        if (e.track) track(at(-1, 0), at(1, 0));
        else path(polyline(at(-1, 0), at(1, 0)));
        break;
      case "arrow": {
        const dir = e.arrow === "start" ? -1 : 1;
        p.arrow(
          at(-dir, 0),
          at(dir, 0),
          sw,
          e.headSize ?? r * 0.76,
          e.headWidth ?? r * 0.55,
          e.arrow === "both",
          e.stroke,
          e.dash,
          e.track ? track : undefined,
        );
        break;
      }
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
        if (e.symbol !== "cross") {
          if (e.dash)
            p.path(
              "M" +
                (x - r) +
                "," +
                y +
                "a" +
                r +
                "," +
                r +
                " 0 1,0 " +
                2 * r +
                ",0a" +
                r +
                "," +
                r +
                " 0 1,0 " +
                -2 * r +
                ",0Z",
              sw,
              e.fill,
              e.stroke ?? "black",
              undefined,
              e.dash,
            );
          else p.circle(x, y, r, sw, e.fill, e.stroke);
        }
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
