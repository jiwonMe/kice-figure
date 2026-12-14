import {plotValue} from "./signal-values.js";
import {signalPart} from "./signal-edit.js";
import {signalAxes} from "./signal-scales.js";
import type {SignalProjection, SignalKnot, SignalPlotMark, SignalPointStyle} from "./signal-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export const pointNames = {
  none: "이름 없음",
  letters: "A, B, C",
  korean: "(가), (나), (다)",
  numbers: "1, 2, 3",
  coords: "(x, y)",
} as const;
export type PointNames = keyof typeof pointNames;
export type PointFormat = {
  names?: PointNames;
  xGuide?: boolean;
  yGuide?: boolean;
  dots?: boolean;
  axisValues?: boolean;
};
const korean = "가나다라마바사아자차카타파하";
export function pointName(mode: PointNames, i: number, p: DiagramPoint): string {
  if (mode === "coords") return plotValue("({x}, {y})", p);
  if (mode === "none") return "";
  if (mode === "numbers") return String(i + 1);
  const alphabet = mode === "korean" ? korean : "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let name = "";
  do {
    name = alphabet[i % alphabet.length] + name;
    i = Math.floor(i / alphabet.length) - 1;
  } while (i >= 0);
  return mode === "korean" ? "(" + name + ")" : name;
}

/** Prefer the upper right quadrant, flipping near adjacent points so labels stay legible. */
export function plotLabels(
  points: DiagramPoint[],
  map: (p: DiagramPoint, i: number) => DiagramPoint,
  fs: number,
  mode: PointNames | string[],
) {
  const positions = points.map(map);
  const placed: {x: number; y: number; width: number}[] = [];
  const round = (n: number) => +n.toFixed(3);
  return positions.map((p, i) => {
    const text = Array.isArray(mode) ? mode[i] : pointName(mode, i, points[i]);
    const width =
      Math.max(
        0.74,
        Array.isArray(mode)
          ? Array.from(text).reduce((n, c) => n + (/[가-힣]/.test(c) ? 1 : 0.55), 0)
          : text.length * 0.55,
      ) * fs;
    const dx = width / 2 + fs * 0.16,
      dy = fs * 0.54;
    let best = {dx, dy: -dy},
      cost = Infinity;
    for (const [x, y] of [
      [dx, -dy],
      [dx, dy],
      [-dx, -dy],
      [-dx, dy],
    ]) {
      // Limit the search when pasting a long measured trace.
      const crowded = positions
        .slice(Math.max(0, i - 64), i + 65)
        .filter(
          (q) => q !== p && Math.abs(q.x - p.x - x) < width / 2 + fs * 0.22 && Math.abs(q.y - p.y - y) < fs * 0.68,
        ).length;
      const overlap = placed
        .slice(-64)
        .filter((q) => Math.abs(q.x - p.x - x) < (width + q.width) / 2 && Math.abs(q.y - p.y - y) < fs).length;
      const score = crowded + overlap;
      if (score < cost) {
        best = {dx: x, dy: y};
        cost = score;
        if (!cost) break;
      }
    }
    placed.push({x: p.x + best.dx, y: p.y + best.dy, width});
    return {text, dx: round(best.dx), dy: round(best.dy)};
  });
}
export function pointProjection(fs: number): SignalProjection {
  const round = (x: number) => +x.toFixed(3);
  return {fromAxis: true, dash: [round(fs * 0.21), round(fs * 0.142)], strokeWidth: Math.max(0.45, round(fs * 0.027))};
}
function formatPoint<T extends SignalPointStyle>(
  source: T,
  style: PointFormat,
  fs: number,
  dot: number,
  label?: SignalPointStyle["label"],
): T {
  const value = {...source};
  for (const k of ["xGuide", "yGuide"] as const) {
    if (style[k] === false) delete value[k];
    else if (style[k]) value[k] ??= pointProjection(fs);
    const g = value[k];
    const token = k === "xGuide" ? "{x}" : "{y}";
    if (g && style.axisValues && !g.label) value[k] = {...g, label: {text: token}};
    if (g && style.axisValues === false && g.label?.text === token) {
      const guide = {...g};
      delete guide.label;
      value[k] = guide;
    }
  }
  if (style.names === "none") delete value.label;
  else if (label) value.label = {...label, ...source.label, text: style.names === "coords" ? "({x}, {y})" : label.text};
  if (style.dots !== undefined) value.dot = style.dots ? source.dot || dot : 0;
  return value;
}

export function decorateKnots(m: SignalPlotMark, knots: SignalKnot[], style: PointFormat) {
  const fs = m.fontSize ?? 26;
  const names =
    style.names && style.names !== "none" ? plotLabels(knots, signalAxes(m).view().map, fs, style.names) : [];
  return knots.map((k, i) => formatPoint(k, style, fs, fs * 0.15, names[i]));
}
export function selectedPlotPoints(m: SignalPlotMark, keys: string[]) {
  if (!keys.length) return;
  const set = new Set<SignalKnot>();
  const axes = signalAxes(m);
  for (const key of keys) {
    const part = signalPart(m, key);
    if (part?.kind !== "knots" && part?.kind !== "series") return;
    const s = m.series[part.i];
    if (s.kind !== "curve") return;
    if (part.kind === "knots") set.add(s.knots[part.j]);
    else for (const k of s.knots) set.add(k);
  }
  if (!set.size) return;
  const positions: DiagramPoint[] = [];
  const points: SignalKnot[] = [];
  const dots: boolean[] = [];
  let canHide = true;
  for (const s of m.series) {
    if (s.kind !== "curve") continue;
    const {map} = axes.view(s);
    for (const k of s.knots)
      if (set.has(k)) {
        positions.push(map(k));
        points.push(k);
        dots.push(!!(k.dot ?? s.dot));
        if (s.markersOnly) canHide = false;
      }
  }
  const state = (a: boolean[]) => (a.length && a.every(Boolean) ? true : a.some(Boolean) ? ("mixed" as const) : false);
  const fs = m.fontSize ?? 26;
  return {
    count: points.length,
    positions,
    xGuide: state(points.map((k) => !!k.xGuide)),
    yGuide: state(points.map((k) => !!k.yGuide)),
    dots: state(dots),
    canHide,
    axisValues: state(
      points.flatMap((k) => [
        ...(k.xGuide ? [k.xGuide.label?.text === "{x}"] : []),
        ...(k.yGuide ? [k.yGuide.label?.text === "{y}"] : []),
      ]),
    ),
    apply(style: PointFormat): SignalPlotMark {
      const labels =
        style.names && style.names !== "none" ? plotLabels(points, (_, i) => positions[i], fs, style.names) : [];
      let i = 0;
      const series = m.series.map((s) => {
        if (s.kind !== "curve" || !s.knots.some((k) => set.has(k))) return s;
        const knots = s.knots.map((k) => {
          if (!set.has(k)) return k;
          const args = s.markersOnly && style.dots === false ? {...style, dots: undefined} : style;
          return formatPoint(k, args, fs, s.dot || +(fs * 0.15).toFixed(3), labels[i++]);
        });
        return {...s, knots};
      });
      return {...m, series};
    },
  };
}
