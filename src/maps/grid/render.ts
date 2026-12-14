import {DiagramPainter} from "../../graphics/diagram.js";
import {isolineMap} from "../../earth/isoline/render.js";
import {printLabelWidth} from "../../print/typography.js";
import {gridLayout, type GridLayout} from "./layout.js";
import type {GridKey, GridMapMark as Grid, GridSymbol} from "./types.js";

function sample(
  p: DiagramPainter,
  g: GridLayout,
  s: GridSymbol,
  x: number,
  y: number,
  w: number,
  h: number,
  origin?: number,
) {
  const {spacing, gw, sw, dot, target} = g;
  if (s === "dot") return p.circle(x, y, dot, 0, "black");
  if (s === "target") {
    p.circle(x, y, target, sw * 1.5, "white");
    p.circle(x, y, target * 0.46, sw * 1.3, "white");
    return;
  }
  if (s === "road") return p.line(x - w / 2, y, x + w / 2, y, g.roadWidth);
  const l = x - w / 2,
    t = y - h / 2;
  if (s === "lines" || s === "hatch" || s === "cross") {
    // Clip each stroke analytically at its cell. Very small pitches still have bounded cost.
    const step = Math.max(spacing, (w + h) / 128);
    let d = "";
    if (s === "lines") {
      for (let dy = h <= step * 1.25 ? h / 2 : step; dy < h; dy += step) d += "M" + l + "," + (t + dy) + "h" + w;
    } else {
      // Register diagonal strokes to the panel, so contiguous shaded cells join.
      const phase = origin == null ? ((w + h) % step) / 2 : (((step * 0.2 - (l - origin + t)) % step) + step) % step;
      for (let v = phase; v < w + h; v += step) {
        const a = Math.max(0, v - h),
          b = Math.min(w, v);
        d += "M" + (l + a) + "," + (t + v - a) + "l" + (b - a) + "," + (a - b);
        if (s === "cross") d += "M" + (l + w - a) + "," + (t + v - a) + "l" + (a - b) + "," + (a - b);
      }
    }
    if (d) p.path(d, gw, undefined, "black", "butt");
  } else p.rect(l, t, w, h, 0, s === "gray" ? "#ccc" : s === "light" ? "#e6e6e6" : s);
}
function entry(p: DiagramPainter, g: GridLayout, k: GridKey, x: number, y: number, boxed: boolean) {
  const fs = g.keySize;
  const point = k.symbol === "dot" || k.symbol === "target";
  const w = point ? fs * 0.86 : fs * (boxed ? 1.76 : 1.25),
    h = fs * (boxed ? 1.1 : 0.93);
  sample(p, g, k.symbol, x + w / 2, y, w, h);
  if (!point && k.symbol !== "road") p.rect(x, y - h / 2, w, h, g.sw);
  if (point) p.text(x + w + fs * 0.32, y, ":", {fontSize: fs});
  const offset = w + fs * (point ? 0.97 : 0.4);
  p.text(x + offset, y, k.text, {fontSize: fs, align: "left"}, k);
  return offset + printLabelWidth(k.text, fs);
}
function legend(p: DiagramPainter, g: GridLayout, m: Grid) {
  const {width, height, keySize: fs, panels} = g;
  let bottom = height;
  for (const {panel, keyX, keyY} of panels) {
    const keys = panel.key ?? [];
    for (const [i, k] of keys.entries()) {
      const y = keyY + i * fs * 1.25;
      entry(p, g, k, keyX, y, false);
      bottom = Math.max(bottom, y + fs * 0.5);
    }
  }
  if (!m.legend?.length) return;
  const key = new DiagramPainter(g.sw),
    pad = fs * 0.76,
    y = bottom + (m.legendGap ?? fs * 0.9);
  let x = pad;
  for (const [i, k] of m.legend.entries()) {
    if (i) x += fs;
    x += entry(key, g, k, x, fs * 1.15, true);
  }
  const w = x + pad;
  key.rect(0, 0, w, fs * 2.3, g.sw);
  p.marks.push(key.group({x: (width - w) / 2, y}));
}
function ruler(p: DiagramPainter, g: GridLayout, m: Grid) {
  if (!m.scale || !g.scale) return;
  const {x, y, xm, ym, size, dir} = g.scale,
    {w, h, sw} = g;
  const draw = (x1: number, y1: number, x2: number, y2: number) => {
    if (m.scale!.arrows) p.arrow({x: x1, y: y1}, {x: x2, y: y2}, sw * 0.84, size * 0.58, size * 0.32, true);
    else p.line(x1, y1, x2, y2, sw);
    for (const [u, v] of [
      [x1, y1],
      [x2, y2],
    ]) {
      const a = x1 === x2 ? size * 0.37 : 0,
        b = y1 === y2 ? size * 0.37 : 0;
      p.line(u - a, v - b, u + a, v + b, sw * 0.86);
    }
  };
  draw(xm - w / 2, y, xm + w / 2, y);
  draw(x, ym - h / 2, x, ym + h / 2);
  p.text(xm, y + size * 0.7, m.scale.text, {fontSize: size}, m.scale);
  p.text(x + dir * size * 0.15, ym, m.scale.text, {fontSize: size, align: dir === 1 ? "left" : "right"}, m.scale);
}

export function gridMap(m: Grid) {
  const g = gridLayout(m),
    {sw, gw, w, h, fs, cell, at, X, Y, panels, height, titleGap, titleSize, unitSize} = g;
  const p = new DiagramPainter(sw);
  for (const {panel: t, x, field} of panels) {
    const mid = x + X.size / 2;
    const unitWidth = t.unit ? printLabelWidth(t.unit, unitSize) : 0;
    const titleWidth = t.title ? printLabelWidth(t.title, titleSize) : 0;
    if (t.title) p.text(mid - unitWidth / 2, -titleGap, t.title, {fontSize: titleSize}, t, "title");
    if (t.unit)
      p.text(mid + titleWidth / 2, -titleGap + (titleSize - unitSize) * 0.3, t.unit, {fontSize: unitSize}, t, "unit");
    p.rect(x, 0, X.size, height, 0, "white");
    for (const [r, row] of (t.fills ?? []).entries())
      for (const [c, s] of row.entries()) {
        if (s) {
          const a = cell(c, r);
          sample(p, g, s, x + a.x, a.y, w, h, x);
        }
      }
    let d = "";
    for (let c = 1; c < X.count; c++) if (c !== X.at) d += "M" + (x + X.start(c)) + ",0v" + height;
    for (let r = 1; r < Y.count; r++) if (r !== Y.at) d += "M" + x + "," + Y.start(r) + "h" + X.size;
    if (d) p.path(d, gw);
    if (field) p.marks.push(isolineMap(field));
    if (X.at) p.rect(x + X.at * w, 0, X.width, height, 0, "black");
    if (Y.at) p.rect(x, Y.at * h, X.size, Y.width, 0, "black");
    p.rect(x, 0, X.size, height, sw);
    for (const [r, row] of (t.values ?? []).entries())
      for (const [c, v] of row.entries()) {
        if (v === "") continue;
        const {x: u, y} = cell(c, r),
          s = t.fills?.[r]?.[c];
        const text = String(v),
          size = Math.min(fs, (w * 0.9) / Math.max(0.01, printLabelWidth(text, 1)));
        p.text(
          x + u,
          y,
          text,
          {
            fontSize: size,
            fill: s === "black" ? "white" : undefined,
            haloWidth: s === "hatch" || s === "lines" || s === "cross" ? size * 0.29 : undefined,
          },
          row,
          c,
        );
      }
    for (const q of t.dots ?? []) {
      const a = at(q);
      sample(p, g, "dot", x + a.x, a.y, w, h);
    }
    for (const q of m.targets ?? []) {
      const a = at(q);
      sample(p, g, "target", x + a.x, a.y, w, h);
    }
  }
  legend(p, g, m);
  ruler(p, g, m);
  p.annotate(m.annotations);
  return p.group(m);
}
