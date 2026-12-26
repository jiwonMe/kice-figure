import { t as tr } from "../i18n/index.js";
import type {DrawingContour} from "./contour-types.js";
export type ColorStop = {offset: number; color: string};

export const finishColors: Record<string, ColorStop[]> = {
  metal: [
    {offset: 0, color: "#666666"},
    {offset: 0.21, color: "#cdcdcd"},
    {offset: 0.37, color: "#ffffff"},
    {offset: 0.43, color: "#eeeeee"},
    {offset: 0.51, color: "#989898"},
    {offset: 0.78, color: "#dfdfdf"},
    {offset: 1, color: "#777777"},
  ],
  glass: [
    {offset: 0, color: "#999999"},
    {offset: 0.08, color: "#fefefe"},
    {offset: 0.22, color: "#d1d1d1"},
    {offset: 0.65, color: "#f6f6f6"},
    {offset: 0.88, color: "#ffffff"},
    {offset: 1, color: "#9c9c9c"},
  ],
  depth: [
    {offset: 0, color: "#ffffff"},
    {offset: 0.46, color: "#f8f8f8"},
    {offset: 1, color: "#999999"},
  ],
  tube: [
    {offset: 0, color: "#484848"},
    {offset: 0.12, color: "#c0c0c0"},
    {offset: 0.5, color: "#ffffff"},
    {offset: 0.88, color: "#c0c0c0"},
    {offset: 1, color: "#484848"},
  ],
};
const round = (n: number) => Math.round(n * 1e4) / 1e4;
const names: Record<string, string> = {
  white: "#ffffff",
  black: "#000000",
  gray: "#808080",
  grey: "#808080",
  transparent: "#00000000",
};
function parseColor(color: string) {
  const source = color.toLowerCase().trim();
  const raw = Object.hasOwn(names, source) ? names[source] : source;
  if (!/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(raw)) return;
  const hex =
    raw.length <= 5
      ? raw
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : raw.slice(1);
  return hex
    .padEnd(8, "f")
    .match(/../g)!
    .map((v) => parseInt(v, 16));
}
/** Inserting a stop keeps the sampled color, including alpha. */
export function sampleGradient(stops: ColorStop[], at: number) {
  const i = stops.findIndex((q) => q.offset > at);
  if (i < 0) return stops.at(-1)!.color;
  if (i === 0) return stops[0].color;
  const a = stops[i - 1],
    b = stops[i];
  const t = (at - a.offset) / (b.offset - a.offset);
  const ac = parseColor(a.color),
    bc = parseColor(b.color);
  if (!ac || !bc) return t <= 0.5 ? a.color : b.color;
  const channels = ac.map((v, j) => Math.round(v + (bc[j] - v) * t));
  if (channels[3] === 255) channels.pop();
  return "#" + channels.map((v) => v.toString(16).padStart(2, "0")).join("");
}
export function reverseGradient(stops: ColorStop[]) {
  return stops.map((q) => ({...q, offset: round(1 - q.offset)})).reverse();
}
export function addStop(stops: ColorStop[], at?: number) {
  if (at === undefined) {
    let index = 0;
    for (let i = 1; i < stops.length - 1; i++)
      if (stops[i + 1].offset - stops[i].offset > stops[index + 1].offset - stops[index].offset) index = i;
    at = (stops[index].offset + stops[index + 1].offset) / 2;
  }
  const offset = round(Math.max(0, Math.min(1, at)));
  const i = stops.findIndex((q, j) => j > 0 && q.offset >= offset);
  const next = stops.slice(),
    index = i === -1 ? stops.length - 1 : i;
  const value = Math.min(stops[index].offset, Math.max(stops[index - 1].offset, offset));
  next.splice(index, 0, {offset: value, color: sampleGradient(stops, value)});
  return {next, index};
}
export function moveStop(stops: ColorStop[], i: number, offset: number, snap = false) {
  if (i <= 0 || i >= stops.length - 1) return stops;
  const value = snap ? Math.round(offset * 10) / 10 : round(offset);
  return stops.map((q, j) =>
    i === j ? {...q, offset: Math.max(stops[i - 1].offset, Math.min(stops[i + 1].offset, value))} : q,
  );
}
export function contourColors(s: DrawingContour): ColorStop[] {
  const stops = [
    {offset: 0, color: s.fill ?? "white"},
    ...(s.colorStops ?? []),
    {offset: 1, color: s.endFill ?? "black"},
  ];
  if (stops.some((q, i) => i > 0 && q.offset < stops[i - 1].offset))
    throw Error(tr('그라데이션 색상은 시작부터 끝까지 순서대로 지정하세요.'));
  return stops;
}
export function setContourColors(s: DrawingContour, stops: ColorStop[]) {
  const next = {...s, fill: stops[0].color, endFill: stops.at(-1)!.color};
  if (stops.length > 2) next.colorStops = stops.slice(1, -1);
  else delete next.colorStops;
  return next;
}
export function radialColors(stops: ColorStop[], start: number) {
  return [stops[0], ...stops.map((q) => ({...q, offset: start + q.offset * (1 - start)}))];
}
