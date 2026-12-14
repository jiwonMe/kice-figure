import {moveLight, radialControl} from "./lighting.js";
import {pointT} from "./motion/path.js";
import {setInputs, sliderValue} from "./parameters.js";
import {offsetOrigin, localPoint, divisionAt, distanceAt, cabinetMove, snap, shiftBy} from "./motion/local.js";
import {labelPt, resizeLabel, lineWidth, pointSize} from "./dials.js";
import {coordinates, length} from "./coordinates.js";
import {
  isFree,
  pointKinds,
  readSource,
  setFields,
  setAnnotation,
  tidy,
  quote,
  type Source,
  type Declaration,
} from "./source.js";
import {translate, moveable, linkedPoints} from "./edit.js";
import type {Vec, Frame, MathInspection, MathScene} from "./types.js";

type View = {dsl: string; inspection: MathInspection; scene: MathScene};
export function toggleIds(ids: string[], id: string, multi: boolean) {
  if (!multi) return [id];
  return ids.includes(id) ? ids.filter((q) => q !== id) : [...ids, id];
}
export function constrained(p: Vec, ref: Vec, shift: boolean, step: number): Vec {
  let {x, y} = p;
  if (shift) {
    const a = (Math.round((Math.atan2(y - ref.y, x - ref.x) * 4) / Math.PI) * Math.PI) / 4;
    const l = length(p, ref);
    const d = step ? Math.round(l / step) * step : l;
    x = ref.x + d * Math.cos(a);
    y = ref.y + d * Math.sin(a);
  } else if (step > 0) {
    x = Math.round(x / step) * step;
    y = Math.round(y / step) * step;
  }
  return {x: tidy(x), y: tidy(y)};
}
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const centerOf = (r: Frame) => ({x: r.x + 0.5 * r.width, y: r.y + 0.5 * r.height});
export function rangeKnob(q: Declaration, side: "xMin" | "xMax", x: number) {
  const b = side === "xMin" ? Math.min(x, +q.fields.xMax - 1e-4) : Math.max(x, +q.fields.xMin + 1e-4);
  return tidy(b);
}
export function draggable(q: Declaration) {
  return !!localPoint(q);
}
export type Handle = {
  id: string;
  part:
    | "depth"
    | "direction"
    | "point"
    | "label"
    | "lightFocus"
    | "lightRadius"
    | "radius"
    | "angle"
    | "azimuth"
    | "height"
    | "seed"
    | "xMin"
    | "xMax"
    | "body"
    | "pointSize"
    | "labelSize"
    | "lineWidth"
    | "axisEnd"
    | "axisLabel";
};
export function liveIds(s: Source, ids: string[]) {
  const expand = ids.flatMap((id) => {
    const q = s.byId.get(id);
    if (!q) return [];
    if (moveable(q)) return [id];
    if (pointKinds.has(q.kind)) return [];
    return linkedPoints(s, [id]).filter((k) => isFree(s.byId.get(k)!));
  });
  return [...new Set(expand)];
}
export function unitFor(scene: MathScene) {
  // ClassGeo maps 28 label units (14 for Text) to 9 print points.
  return ((scene.width / scene.widthMm) * ((9 * 25.4) / 72)) / 28;
}
const directions = ["right", "bottom-right", "bottom", "bottom-left", "left", "top-left", "top", "top-right"];
export function moveHandle(
  v: View,
  hit: Handle,
  ids: string[],
  from: Vec,
  to: Vec,
  shift: boolean,
  step: number,
  zoom = 1,
) {
  const {inspection: ins, dsl} = v;
  const {points: pts, frame} = ins;
  const s = readSource(dsl),
    q = s.byId.get(hit.id);
  if (!q || !frame) return dsl;
  const {id, part} = hit,
    f = q.fields;
  const c = coordinates(frame, v.scene),
    p = pts[id];
  const u = unitFor(v.scene);
  const delta = {x: to.x - from.x, y: to.y - from.y};
  // Match the visual anchor instead of jumping by the initial hit offset.
  if (part === "point" && p && !isFree(q)) to = shiftBy(p, delta);
  const local = localPoint(q);
  if (part === "direction" && q.kind === "VectorOffset" && Number.isFinite(+f.ux + +f.uy)) {
    const o = pts[offsetOrigin(q)];
    if (!o || length(o, to) < 1e-6 || length(o, from) < 1e-6) return dsl;
    const angle =
      Math.atan2(+f.uy, +f.ux) + Math.atan2(o.y - to.y, to.x - o.x) - Math.atan2(o.y - from.y, from.x - o.x);
    const phi = shift ? (Math.round((angle * 12) / Math.PI) * Math.PI) / 12 : angle;
    const r = Math.hypot(+f.ux, +f.uy) || 1;
    return setFields(dsl, id, {ux: tidy(r * Math.cos(phi)), uy: tidy(r * Math.sin(phi))});
  }
  if ((part === "depth" || part === "point") && local === "space")
    return setFields(dsl, id, cabinetMove(q, delta, c.scale, shift ? 0.5 : step, part === "depth"));
  if (part === "point" && local === "offset") {
    const f = distanceAt(q, pts, delta, c.scale, shift ? 0.5 : step);
    return f ? setFields(dsl, id, f) : dsl;
  }
  if (part === "lineWidth" || part === "pointSize" || part === "labelSize") {
    const origin =
      part === "pointSize" ? p : part === "labelSize" && ins.labels[id] ? centerOf(ins.labels[id]) : undefined;
    const distance = (origin ? length(origin, to) - length(origin, from) : -delta.y) * zoom;
    const scaled = (base: number, multiplier: number, low: number, high: number) => {
      const v = base + distance * multiplier,
        step = shift ? 0.5 : 0.05;
      return tidy(clamp(Math.round(v / step) * step, low, high));
    };
    if (part === "labelSize") {
      const pt = scaled(labelPt(s, q), 0.15, 2, 100);
      return ids.reduce((out, k) => (ins.labels[k] && s.byId.has(k) ? resizeLabel(out, s.byId.get(k)!, pt) : out), dsl);
    }
    const size = part === "pointSize" ? scaled(pointSize(s, q), 0.1, 0, 30) : scaled(lineWidth(s, q), 0.05, 0.05, 50);
    return ids.reduce(
      (out, k) =>
        (part === "pointSize" ? pts[k] : ins.paths[k]) && s.byId.has(k) ? setAnnotation(out, k, {[part]: size}) : out,
      dsl,
    );
  }
  if (part === "label" && q.kind === "AngleAnnotation" && ins.labels[id]) {
    const b = pts[q.positional[1]];
    if (!b) return dsl;
    const label = centerOf(ins.labels[id]);
    const change = (length(b, {x: label.x + delta.x, y: label.y + delta.y}) - length(b, label)) / u;
    return setFields(dsl, id, {labelOffset: tidy(clamp(+(f.labelOffset ?? 10) + change, -200, 500))});
  }
  if (part === "label" && ["Segment", "Vector"].includes(q.kind)) {
    const [a, b] = (q.positional[0] ?? "").split(/\s*->\s*/).map((k) => pts[k]);
    if (!a || !b) return dsl;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      L = length(a, b) || 1;
    const t = ((to.x - a.x) * dx + (to.y - a.y) * dy) / (L * L);
    const side = ((to.y - a.y) * dx - (to.x - a.x) * dy) / L;
    return setAnnotation(dsl, id, {
      labelSide: quote(side > 0 ? "right" : "left"),
      labelOffset: tidy(Math.abs(side) / u),
      labelAnchor: quote(t < 0.25 ? "start" : t > 0.75 ? "end" : "middle"),
    });
  }
  if (part === "label" && p && ins.labels[id]) {
    const r = ins.labels[id];
    const x = r.x + 0.5 * r.width + delta.x - p.x,
      y = r.y + 0.5 * r.height + delta.y - p.y;
    const i = (Math.round((Math.atan2(y, x) * 4) / Math.PI) + 8) % 8;
    const distance = clamp(
      (Math.hypot(x, y) - Math.hypot(i === 2 || i === 6 ? 0 : r.width / 2, i === 0 || i === 4 ? 0 : r.height / 2)) / u,
      0,
      400,
    );
    return setAnnotation(dsl, id, {labelPosition: quote(directions[i]), labelDistance: tidy(distance)});
  }
  if (part === "lightFocus" || part === "lightRadius") return moveLight(s, q, pts, c.scale, part, delta, shift);
  if (part === "radius" && pts[f.center]) {
    const control = radialControl(s, q);
    if (!control) return dsl;
    const radius = tidy(Math.max(0.001, length(pts[f.center], to) / c.scale));
    return control.variable
      ? setInputs(dsl, {[control.variable]: control.slider ? sliderValue(radius, control.slider) : radius})
      : setFields(dsl, id, {radius});
  }
  if (part === "angle" && pts[q.positional[1]])
    return setFields(dsl, id, {radius: tidy(clamp(length(pts[q.positional[1]], to) / u, 4, 500))});
  if (part === "azimuth")
    return setFields(dsl, id, {
      azimuth: tidy(+f.azimuth + (delta.x * 278) / v.scene.width),
      elevation: tidy(clamp(+f.elevation - (delta.y * 175) / v.scene.height, -89, 89)),
    });
  if (part === "height") {
    const a = f.at.slice(1, -1).split(",").map(Number);
    a[2] = tidy(a[2] - delta.y / c.scale);
    return setFields(dsl, id, {at: "[" + a.join(",") + "]"});
  }
  if (part === "xMin" || part === "xMax") return setFields(dsl, id, {[part]: rangeKnob(q, part, c.world(to).x)});
  if (part === "point" && q.kind === "PointOnPath") {
    const parent = s.byId.get(q.positional[0]);
    if (!parent) return dsl;
    const t = pointT(parent, ins, c, to, +f.t);
    const by = parent.kind === "Circle" ? 1 / 24 : parent.kind === "Ray" ? 0.5 : 0.05;
    return setFields(dsl, id, {t: shift ? snap(t, by) : t});
  }
  if (part === "point" && q.kind === "ArcEnd" && Number.isFinite(+f.angle)) {
    const b = pts[f.center];
    if (!b) return dsl;
    const theta = Math.atan2(b.y - to.y, to.x - b.x),
      snap = Math.PI / 12;
    const radians = shift ? Math.round(theta / snap) * snap : theta;
    return setFields(dsl, id, {angle: tidy(radians + 2 * Math.PI * Math.round((+f.angle - radians) / (2 * Math.PI)))});
  }
  if (part === "point" && (q.kind === "DilatePoint" || q.kind === "Division")) {
    const [a, b] =
      q.kind === "Division"
        ? q.positional.map((k) => pts[k])
        : q.positional[0]
            .split(/\s+about\s+/)
            .reverse()
            .map((k) => pts[k]);
    if (!a || !b || length(a, b) < 1e-7) return dsl;
    const v = ((to.x - a.x) * (b.x - a.x) + (to.y - a.y) * (b.y - a.y)) / length(a, b) ** 2;
    const t = shift ? Math.round(v * 10) / 10 : v;
    if (q.kind === "DilatePoint") return setFields(dsl, id, {factor: tidy(t)});
    const pair = divisionAt(q, t);
    return pair ? setFields(dsl, id, pair) : dsl;
  }
  if (part === "point" && q.kind === "RotatePoint") {
    const [a, b] = q.positional[0].split(/\s+about\s+/).map((k) => pts[k]);
    if (a && b) {
      const deg = (180 / Math.PI) * (Math.atan2(b.y - to.y, to.x - b.x) - Math.atan2(b.y - a.y, a.x - b.x));
      const rot = shift ? Math.round(deg / 15) * 15 : deg;
      return setFields(dsl, id, {angle: tidy(rot + 360 * Math.round((+f.angle - rot) / 360))});
    }
    return dsl;
  }
  const start = c.world(from),
    end = c.world(to),
    anchor =
      part === "seed"
        ? (ins.seeds?.[id] ?? (Number.isFinite(+f.seedX + +f.seedY) ? c.canvas({x: +f.seedX, y: +f.seedY}) : undefined))
        : p,
    base = anchor ? c.world(anchor) : start;
  const target = constrained({x: base.x + end.x - start.x, y: base.y + end.y - start.y}, base, shift, step);
  return translate(dsl, liveIds(s, ids), {x: target.x - base.x, y: target.y - base.y});
}
