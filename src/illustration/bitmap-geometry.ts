import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {printLabelWidth} from "../print/typography.js";
import type {BitmapPlateMark as Plate, PlateNote, PlateTip} from "./bitmap-types.js";

type Frame = Pick<Plate, "width" | "height" | "strokeWidth" | "fontSize">;
export const onPage = (m: Frame, p: Point): Point => ({x: p.x * m.width, y: p.y * m.height});
const round = (n: number) => Math.round(n * 1e6) / 1e6;
export const onImage = (m: Frame, p: Point): Point => ({x: round(p.x / m.width), y: round(p.y / m.height)});
const diff = (p: Point, q: Point) => ({x: p.x - q.x, y: p.y - q.y});
const offset = (p: Point, v: Point, d: number) => ({x: p.x + d * v.x, y: p.y + d * v.y});
const unit = (v: Point) => {
  const d = Math.hypot(v.x, v.y) || 1;
  return {x: v.x / d, y: v.y / d};
};
const normal = (v: Point) => ({x: -v.y, y: v.x});
export const mid = (a: Point, b: Point) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
const pt = (a: Point) => round(a.x) + "," + round(a.y);
const path = (a: Point, b: Point) => "M" + pt(a) + "L" + pt(b);
type Box = {x: number; y: number; width: number; height: number};
export type PlateInk = {d: string; width: number; stroke: string; fill?: string; dash?: number[]};
export type PlateCaption = Box & {
  size: number;
  lines: string[];
  lineHeight: number;
  font: string;
  italic?: boolean;
  color: string;
  halo: number;
};
export type PlateGeometry = {
  ink: PlateInk[];
  label?: PlateCaption;
  grips: {a: Point; b?: Point; via?: Point; offset?: Point};
  bounds: Box;
};

function ellipse(c: Point, rx: number, ry = rx) {
  const arc = "A" + round(rx) + "," + round(ry) + " 0 1 0 ";
  return "M" + pt({x: c.x - rx, y: c.y}) + arc + pt({x: c.x + rx, y: c.y}) + arc + pt({x: c.x - rx, y: c.y}) + "Z";
}
function box(c: Point, w: number, h: number, r = 0) {
  const x = round(c.x - w / 2),
    y = round(c.y - h / 2);
  if (!r) return "M" + x + "," + y + "h" + round(w) + "v" + round(h) + "h" + round(-w) + "Z";
  r = Math.min(r, w / 2, h / 2);
  return `M${x + r},${y}h${w - 2 * r}q${r},0 ${r},${r}v${h - 2 * r}q0,${r} ${-r},${r}h${2 * r - w}q${-r},0 ${-r},${-r}v${2 * r - h}q0,${-r} ${r},${-r}Z`;
}
export function measurement(a: Point, b: Point, shift: number) {
  const n = normal(unit(diff(b, a)));
  const left = offset(a, n, shift),
    right = offset(b, n, shift);
  return {n, left, right, center: mid(left, right)};
}
export function labelFont(text: string) {
  if (/^(?:\([가-힣]\)|[ㄱ-ㅎ]|[A-Z]|[①-⑳])$/.test(text.trim())) return "kice:serif";
  return /[가-힣ㄱ-ㅎ]/.test(text) ? "kice:gothic" : "kice:math";
}
function caption(
  n: Extract<PlateNote, {text: string}>,
  c: Point,
  size: number,
  color: string,
  halo: number,
): PlateCaption {
  const lines = n.text.split("\n"),
    lineHeight = size * 1.23;
  let width = Math.max(size * 0.62, ...lines.map((s) => printLabelWidth(s, size)));
  let height = size + (lines.length - 1) * lineHeight;
  if (n.frame === "circle") width = height = Math.max(width, height) + size * 0.54;
  else if (n.frame && n.frame !== "none") {
    width += size * 0.72;
    height += size * 0.38;
  }
  return {
    ...c,
    width,
    height,
    lines,
    size,
    color,
    halo,
    lineHeight,
    italic: n.italic,
    font: n.font ?? labelFont(n.text),
  };
}
/** Intersect the live glyph block extended by a small clearance. Never send
 * a leader through its own caption if a label is moved over the target. */
function contact(label: PlateCaption, toward: Point, circle: boolean) {
  const v = diff(toward, label);
  const gap = label.size * 0.19;
  const scale = circle
    ? Math.hypot(v.x, v.y) / (label.width / 2 + gap)
    : Math.max(Math.abs(v.x) / (label.width / 2 + gap), Math.abs(v.y) / (label.height / 2 + gap));
  return scale <= 1 ? undefined : offset(label, v, 1 / scale);
}
export function plateGeometry(m: Frame, n: PlateNote): PlateGeometry {
  const sw = n.strokeWidth ?? m.strokeWidth ?? 1.2,
    fs = ("fontSize" in n ? n.fontSize : undefined) ?? m.fontSize ?? 18;
  const color = n.stroke ?? "#111111",
    halo = n.halo ?? 0;
  const ink: PlateInk[] = [];
  const a = onPage(m, "a" in n ? n.a : n);
  const b = "b" in n ? onPage(m, n.b) : undefined;
  const via = "via" in n && n.via ? onPage(m, n.via) : undefined;
  const grips: PlateGeometry["grips"] = {a, b, via};
  const bounds = [a];
  if (b) bounds.push(b);
  if (via) bounds.push(via);
  const add = (d: string, fill?: string, dash?: number[], width = sw) => {
    if (halo) ink.push({d, stroke: "#ffffff", width: width + 2 * halo, fill: fill ? "#ffffff" : undefined, dash});
    ink.push({d, width, fill, stroke: color, dash});
  };
  const tip = (p: Point, from: Point, style: PlateTip) => {
    if (style === "none") return;
    const axis = unit(diff(from, p)),
      perp = normal(axis);
    if (style === "dot" || style === "ring") {
      const radius = n.size ?? Math.max(sw * 1.9, fs * 0.14);
      add(ellipse(p, radius), style === "dot" ? color : "#ffffff", undefined, style === "dot" ? 0 : sw);
      return;
    }
    const length = n.size ?? Math.max(sw * 5, fs * 0.42),
      q = offset(p, axis, length);
    if (axis.x || axis.y)
      add(
        path(offset(q, perp, length * 0.34), p) +
          "L" +
          pt(offset(q, perp, -length * 0.34)) +
          (style === "filled" ? "Z" : ""),
        style === "filled" ? color : undefined,
        undefined,
        style === "filled" ? sw * 0.58 : sw,
      );
  };
  let label: PlateCaption | undefined;
  if (n.kind === "point") {
    const r = n.size ?? fs * 0.19;
    add(ellipse(a, r), n.hollow ? "#ffffff" : color, undefined, n.hollow ? sw : 0);
    bounds.push({x: a.x - r, y: a.y - r}, {x: a.x + r, y: a.y + r});
  } else if (n.kind === "label") label = caption(n, a, fs, color, halo);
  else if (n.kind === "dimension") {
    const d = n.offset ?? fs * 1.24,
      {left, right, n: axis, center} = measurement(a, b!, d);
    grips.offset = center;
    bounds.push(left, right);
    label = caption(n, center, fs, color, halo);
    if (d) {
      for (const [start, end] of [
        [a, left],
        [b!, right],
      ])
        add(path(start, offset(end, axis, Math.sign(d) * fs * 0.23)), undefined, undefined, sw * 0.76);
    }
    if (!n.text) add(path(left, right), undefined, n.dash);
    else
      for (const p of [left, right]) {
        const end = contact(label, p, n.frame === "circle");
        if (end) add(path(p, end), undefined, n.dash);
      }
    tip(left, right, "filled");
    tip(right, left, "filled");
  } else if (n.kind === "ellipse" || n.kind === "box") {
    const w = Math.abs(b!.x - a.x),
      h = Math.abs(b!.y - a.y),
      center = mid(a, b!);
    add(n.kind === "ellipse" ? ellipse(center, w / 2, h / 2) : box(center, w, h), n.fill, n.dash);
  } else if (n.kind === "arrow" || n.kind === "line" || n.kind === "leader") {
    const leader = n.kind === "leader";
    if (leader) label = caption(n, b!, fs, color, halo);
    let bend = via,
      end = b;
    if (label) {
      end = contact(label, bend ?? a, leader && n.frame === "circle");
      if (!end && bend) {
        bend = undefined;
        end = contact(label, a, leader && n.frame === "circle");
      }
      if (end && !contact(label, a, leader && n.frame === "circle")) end = undefined;
    }
    if (end) {
      const route = !bend
        ? path(a, end)
        : n.curve
          ? "M" + pt(a) + "Q" + pt(bend) + " " + pt(end)
          : path(a, bend) + "L" + pt(end);
      add(route, undefined, n.dash);
      const style = n.tip ?? (leader ? "dot" : n.kind === "arrow" ? "filled" : "none");
      if (leader || n.double) tip(a, bend ?? end, style);
      if (!leader) tip(end, bend ?? a, style);
    }
  }
  if (label) {
    bounds.push(
      {x: label.x - label.width / 2, y: label.y - label.height / 2},
      {x: label.x + label.width / 2, y: label.y + label.height / 2},
    );
    if ("frame" in n && n.frame && n.frame !== "none") {
      add(
        n.frame === "circle"
          ? ellipse(label, label.width / 2)
          : box(label, label.width, label.height, n.frame === "round" ? fs * 0.32 : 0),
        "#ffffff",
      );
    }
  }
  const xs = bounds.map((p) => p.x),
    ys = bounds.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return {label, ink, grips, bounds: {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y}};
}
