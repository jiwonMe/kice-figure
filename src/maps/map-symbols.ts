import {captionFace, lineStep} from "./caption-style.js";
import type {Mark, RadialGradient} from "vega";
import {capitalGlyph} from "../graphics/capital.js";
import {extent} from "./map-leader.js";
import {bindText} from "../print/text-source.js";
import type {MapPin, MapPlaceLabel} from "./world-types.js";

const val = <const T>(value: T) => ({value});
function symbolPath(shape: MapPin["symbol"], r: number) {
  const n = shape === "triangle" ? 3 : shape === "star" ? 10 : 4;
  const path = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n - Math.PI / 2 + (shape === "square" ? Math.PI / 4 : 0);
    const d = shape === "star" && i % 2 === 1 ? r * 0.425 : r;
    path.push((i ? "L" : "M") + (d * Math.cos(a)).toFixed(4) + "," + (d * Math.sin(a)).toFixed(4));
  }
  return path.join("") + "Z";
}
function shade(color: string): RadialGradient {
  const short = color.match(/^#([a-f\d])([a-f\d])([a-f\d])$/i);
  const hex = short ? short[1].repeat(2) + short[2].repeat(2) + short[3].repeat(2) : color.slice(1);
  const c = /^[a-f\d]{6}$/i.test(hex) ? parseInt(hex, 16) : 0x777777;
  const rgb = [c >> 16, (c >> 8) & 255, c & 255];
  return {
    gradient: "radial",
    x1: 0.5,
    y1: 0.5,
    r1: 0,
    x2: 0.5,
    y2: 0.5,
    r2: 0.5,
    stops: [
      [0, 1],
      [0.22, 0.95],
      [0.58, 0.62],
      [0.87, 0.18],
      [1, 0],
    ].map(([offset, alpha]) => ({offset, color: "rgba(" + rgb.join(",") + "," + alpha + ")"})),
  };
}
const ellipse = (rx: number, ry: number) => {
  const arc = "a" + rx + "," + ry + " 0 1,0 ";
  return "M" + -rx + ",0" + arc + 2 * rx + ",0" + arc + -2 * rx + ",0Z";
};
function captionLength(pin: MapPin, dx: number, dy: number, length: number, fs: number) {
  if (pin.leaderGap === undefined || !pin.label) return fs * 0.48;
  const {width, height} = extent(pin.label, fs, pin);
  const angle = ((pin.labelAngle ?? 0) * Math.PI) / 180;
  const u = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) / length;
  const v = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) / length;
  return Math.min(width / (2 * u), height / (2 * v)) + pin.leaderGap;
}
export function pinMarks(
  pin: MapPin,
  x: number,
  y: number,
  defaultSize: number,
  ink: string,
  layer: "all" | "area" | "caption" = "all",
) {
  const marks: Mark[] = [];
  const {dx = 0, dy = -18, radius = 5, area, symbol = "dot", fontSize: size = defaultSize} = pin;
  const at = {x: val(x), y: val(y)};
  const length = Math.hypot(dx, dy);
  if (layer !== "area" && !pin.card && pin.leader && length > size * 0.5) {
    const angle = ((area?.angle ?? 0) * Math.PI) / 180;
    const edge = area
      ? length /
        Math.hypot(
          (dx * Math.cos(angle) + dy * Math.sin(angle)) / area.rx,
          (dy * Math.cos(angle) - dx * Math.sin(angle)) / area.ry,
        )
      : symbol === "none"
        ? 0
        : radius;
    const end = 1 - captionLength(pin, dx, dy, length, size) / length;
    if (edge / length < end)
      marks.push({
        type: "rule",
        encode: {
          update: {
            x: val(x + (dx * edge) / length),
            y: val(y + (dy * edge) / length),
            x2: val(x + dx * end),
            y2: val(y + dy * end),
            stroke: val(ink),
            strokeWidth: val(pin.leaderWidth ?? 0.85),
          },
        },
      });
  }
  if (area && layer !== "caption") {
    const {rx, ry, angle = 0, edge = "dashed"} = area;
    if (edge === "soft") {
      // Vega normalizes a radial pattern to a square. Scale the unit circle
      // at the path transform so the fade follows both editable radii.
      const color = pin.fill && pin.fill !== "transparent" ? pin.fill : "#777777";
      marks.push({
        type: "path",
        encode: {
          update: {
            ...at,
            angle: val(angle),
            scaleX: val(rx),
            scaleY: val(ry),
            path: val(ellipse(1, 1)),
            fill: val(shade(color)),
          },
        },
      });
    } else
      marks.push({
        type: "path",
        encode: {
          update: {
            ...at,
            angle: val(angle),
            path: val(ellipse(rx, ry)),
            fill: val(pin.fill ?? "transparent"),
            stroke: val(ink),
            strokeWidth: val(edge === "none" ? 0 : (pin.strokeWidth ?? 1.8)),
            ...(edge === "dashed" && {strokeDash: {value: [5, 3]}}),
          },
        },
      });
  } else if (!area && symbol === "capital") {
    marks.push(...capitalGlyph(x, y, radius, pin, ink));
  } else if (!area && symbol !== "none") {
    const update = {
      ...at,
      fill: val(pin.fill ?? (symbol === "ring" ? "white" : ink)),
      stroke: val(ink),
      strokeWidth: val(pin.strokeWidth ?? (symbol === "ring" ? 1.2 : 0)),
    };
    if (symbol === "dot" || symbol === "ring")
      marks.push({type: "symbol", encode: {update: {...update, shape: val("circle"), size: val(4 * radius ** 2)}}});
    else
      marks.push({
        type: "path",
        encode: {update: {...update, strokeJoin: val("round"), path: val(symbolPath(symbol, radius))}},
      });
  }
  if (layer !== "area" && pin.label && !pin.card)
    captionMarks(marks, pin, pin.label, "label", x + dx, y + dy, size, ink);
  return marks;
}

export function captionMarks(
  marks: Mark[],
  pin: MapPin | MapPlaceLabel,
  text: string,
  key: "label" | "text",
  x: number,
  y: number,
  size: number,
  ink: string,
  haloWidth = 0,
) {
  const start = marks.length;
  const lines = text.split("\n");
  const a = ((pin.labelAngle ?? 0) * Math.PI) / 180;
  const halo = pin.haloWidth ?? haloWidth;
  for (const [i, line] of lines.entries()) {
    const shift = (i - (lines.length - 1) / 2) * lineStep(pin, size);
    const anchor = {
      x: val(x - shift * Math.sin(a)),
      y: val(y + shift * Math.cos(a)),
      text: val(line),
      fontSize: val(size),
      align: val("center"),
      baseline: val("middle"),
      font: val(captionFace(pin) ?? "kice:math"),
      ...(pin.labelAngle && {angle: val(pin.labelAngle)}),
    };
    if (halo > 0)
      marks.push({
        type: "text",
        aria: false,
        encode: {
          update: {
            ...anchor,
            fill: val("#ffffff"),
            stroke: val("#ffffff"),
            strokeWidth: val(halo),
            strokeJoin: val("round"),
          },
        },
      });
    marks.push({type: "text", encode: {update: {...anchor, fill: val(pin.labelFill ?? ink)}}});
  }
  bindText(marks, start, pin, key, "block");
}
