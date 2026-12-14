import {radialPoint} from "../../charts/radial-geometry.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {compass, windCaption, windRings, windStep, windZero, type WindStyle, type WindRose} from "./model.js";

export function windAxis(s: WindStyle, r: number) {
  const rings = windRings(s),
    step = windStep(s),
    inner = windZero(s) * r;
  const px = (r - inner) / (rings * step);
  const at = (v: number) => inner + px * v;
  const ticks = Array.from({length: rings}, (_, i) => ({value: (i + 1) * step, r: at((i + 1) * step)}));
  return {r, inner, step, px, ticks, at};
}

export function windLayout(s: WindStyle, p: WindRose, point: Point) {
  const x = point.x + (p.dx ?? 0),
    y = point.y + (p.dy ?? 0);
  const axis = windAxis(s, p.radius ?? s.radius);
  const names = compass(p.values.length);
  const samples = p.values.map((value, i) => {
    const angle = (i * 360) / names.length;
    const r = axis.at(value);
    return {i, name: names[i], angle, r, value, unit: radialPoint(1, angle), ...radialPoint(r, angle)};
  });
  const reach = Math.max(axis.r, ...samples.map((q) => q.r));
  const box = {x: x - reach, y: y - reach, width: reach * 2, height: reach * 2};
  return {...axis, x, y, samples, reach, box};
}
export function windKey(s?: WindStyle) {
  const l = s?.legend;
  if (!s || !l) return;
  const r = l.radius ?? s.radius,
    fs = l.fontSize ?? r * 0.43;
  const lines = (l.label ?? windCaption).split("\n");
  const width = l.width ?? Math.max(r * 2 + fs * 3.6, fs * 7.6);
  const height = l.height ?? r * 2 + fs * (4.3 + lines.length * 1.24);
  const box = {x: l.x, y: l.y, width, height};
  const x = width / 2,
    y = (height - fs * (1.16 + lines.length * 1.24)) / 2;
  const textY = height - fs * (1.12 + (lines.length - 1) * 1.24);
  const side = l.opening === "west" ? -1 : 1;
  return {...windAxis(s, r), x, y, box, fs, l, lines, side, textY};
}
