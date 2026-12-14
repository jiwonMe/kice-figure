import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {printLabelWidth} from "../../print/typography.js";
import type {IsolineMapMark as Field, FieldScale, FieldNorth} from "./types.js";

/** Keep a corner key flush with the nearest edge. Farther into the map it
 * becomes a floating box around the actual symbol and its text. */
function frame(m: Field, points: Point[], pad: number, snap: number, horizontal = pad) {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const edge = (x: number, target: number) => (Math.abs(x - target) < snap ? target : x);
  const x = edge(Math.min(...xs) - horizontal, 0),
    y = edge(Math.min(...ys) - pad, 0);
  const right = edge(Math.max(...xs) + horizontal, m.width),
    bottom = edge(Math.max(...ys) + pad, m.height);
  return {x, y, width: right - x, height: bottom - y};
}

export function northLayout(n: FieldNorth, m: Field) {
  const a = ((n.angle ?? 0) * Math.PI) / 180;
  const w = n.width ?? n.height * 0.55,
    scale = w / (n.height * 0.461);
  const along = (t: number, v = 0) => ({
    x: n.x + n.height * (Math.sin(a) * t - Math.cos(a) * v * scale),
    y: n.y - n.height * (Math.cos(a) * t + Math.sin(a) * v * scale),
  });
  const base = along(-0.5),
    tip = along(0.5),
    arm = 0.345;
  const left = along(arm - 0.5, 0.334),
    right = along(arm - 0.5, -0.127);
  const box = n.boxed ? frame(m, [base, tip, left, right], n.height * 0.08, n.height * 0.32, n.paddingX) : undefined;
  return {base, tip, left, right, box, scale, arm};
}
export function barLayout(b: FieldScale, m: Field) {
  const {x, y, width, style} = b;
  const fs = b.fontSize ?? (m.fontSize ?? 20) * 0.8,
    sw = b.strokeWidth ?? fs * 0.09;
  const dir = b.below ? 1 : -1,
    h = fs * 0.34,
    split = style === "split";
  const baseline = y + dir * fs * (split ? 0.91 : 0.8);
  const unit = (b.alignValue ?? split) ? /^[0-9.,]+(\s*[^0-9.,]+)$/.exec(b.text)?.[1] : undefined;
  const tx = x + (b.hideZero ? width * 0.5 : width + (unit ? printLabelWidth(unit, fs) * 0.5 : 0));
  const half = printLabelWidth(b.text, fs) * 0.5;
  const box = b.boxed
    ? frame(
        m,
        [
          {x, y: y - (split ? h * 0.5 : 0)},
          {x: x + width, y: y + (split ? h * 0.5 : 0)},
          {x: b.hideZero ? x : x - fs * 0.27, y: baseline},
          {x: tx - half, y: baseline - fs * 0.51},
          {x: tx + half, y: baseline + fs * 0.51},
        ],
        fs * 0.2,
        fs * 1.01,
      )
    : undefined;
  return {box, fs, sw, dir, h, baseline, tx};
}
