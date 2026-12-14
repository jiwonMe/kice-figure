import {removeStudyArea} from "./areas.js";
import type {StudyArea} from "../../graphics/study-area.js";
import type {IsolineMapMark as Field, ContourLine, ContourSite, SiteLocation} from "./types.js";
import {fieldLayout, fieldLine, labelsOf, type FieldLayout} from "./layout.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {splitSegment, type CurveKnot} from "../../graphics/cubic.js";
import {roundedPath} from "../../graphics/curve-ruler.js";
import {contourRing} from "./presets.js";

const fix = (x: number) => +x.toFixed(5);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const move = (p: Point, u: number, v: number) => ({x: fix(p.x + u), y: fix(p.y + v)});
export const isoLine = (i: number) => "iso:" + i;
export const isoKnot = (i: number, j: number) => "isoNode:" + i + ":" + j;
export const isoValue = (i: number, j: number) => "isoLabel:" + i + ":" + j;
export const isoSite = (i: number) => "isoSite:" + i;
export type FieldEdit = {next: Field; key: string};

export type IsolinePart =
  | {kind: "iso" | "isoNode" | "isoLabel"; i: number; j: number; q: ContourLine}
  | {kind: "isoSite"; i: number; s: ContourSite}
  | {kind: "isoArea"; i: number; area: StudyArea}
  | {kind: "isoNorth"}
  | {kind: "isoScale"};
export function isolinePart(m: Field, key?: string): IsolinePart | undefined {
  const [kind, a, b] = key?.split(":") ?? [];
  const i = Number(a),
    j = b == null ? 0 : Number(b),
    q = m.lines[i];
  if (kind === "iso" && q) return {kind, i, j, q} as const;
  if (kind === "isoNode" && q?.knots[j]) return {kind, i, j, q} as const;
  if (kind === "isoLabel" && q?.value && labelsOf(q)[j] != null) return {kind, i, j, q} as const;
  if (kind === "isoSite" && m.stations?.[i]) return {kind, i, s: m.stations[i]} as const;
  if (kind === "isoArea" && m.areas?.[i]) return {kind, i, area: m.areas[i]};
  if (kind === "isoNorth" && m.north) return {kind} as const;
  if (kind === "isoScale" && m.scaleBar) return {kind} as const;
}
export const replaceLine = (m: Field, i: number, q: ContourLine): Field => ({
  ...m,
  lines: m.lines.map((v, k) => (i === k ? q : v)),
});
export const replaceSite = (m: Field, i: number, s: ContourSite): Field => ({
  ...m,
  stations: m.stations?.map((v, k) => (i === k ? s : v)),
});

export function removeIsolinePart(m: Field, key: string): Field | undefined {
  const p = isolinePart(m, key);
  if (!p) return;
  if (p.kind === "isoNorth" || p.kind === "isoScale") {
    const next = {...m};
    delete next[p.kind === "isoNorth" ? "north" : "scaleBar"];
    return next;
  }
  if (p.kind === "isoArea") return {...m, areas: removeStudyArea(m.areas!, p.i)};
  if (p.kind === "isoSite") return {...m, stations: m.stations!.filter((_, i) => i !== p.i)};
  const {q, i, j} = p;
  if (p.kind === "isoLabel") return replaceLine(m, i, {...q, labels: labelsOf(q).filter((_, k) => k !== j)});
  if (p.kind === "isoNode" && q.knots.length > 2) {
    const knots = q.knots.filter((_, k) => k !== j);
    return replaceLine(m, i, {...q, knots, ...(knots.length === 2 && {closed: false})});
  }
  // A deleted contour releases its sites at their last printed positions.
  const ruler = fieldLine(m, q).ruler;
  const lines = m.lines.filter((_, k) => k !== i);
  const stations = m.stations?.map((s) =>
    "line" in s.position && s.position.line === q.id ? {...s, position: move(ruler.at(s.position.at), 0, 0)} : s,
  );
  return {...m, lines, ...(stations && {stations})};
}

function unused(items: {id: string}[], letter = false) {
  const used = new Set(items.map((q) => q.id));
  for (let i = 1; ; i++) {
    const id = letter ? (i <= 26 ? String.fromCharCode(64 + i) : "P" + (i - 26)) : "L" + i;
    if (!used.has(id)) return id;
  }
}
export function nextValue(value: string | undefined, interval = 1) {
  if (!value?.trim()) return String(interval);
  const n = /^([+−-]?)(\d+(?:\.\d+)?)(.*)$/u.exec(value.trim());
  if (!n) return value;
  const number = fix((n[1] === "−" || n[1] === "-" ? -1 : 1) * Number(n[2]) + interval);
  if (!Number.isFinite(number)) return value;
  const digits = Math.min(5, Math.max(n[2].split(".")[1]?.length ?? 0, String(interval).split(".")[1]?.length ?? 0));
  return (number < 0 ? "−" : number > 0 && n[1] === "+" ? "+" : "") + Math.abs(number).toFixed(digits) + n[3];
}
export function nextContour(m: Field, knots: CurveKnot[], closed = false, value?: string): FieldEdit {
  const last = m.lines.at(-1);
  const q: ContourLine = {id: unused(m.lines), knots, closed, value: value ?? nextValue(last?.value, m.interval)};
  if (q.value) q.labels = [clearestLabel(m, q)];
  const next = {...m, lines: [...m.lines, q]};
  return {next, key: isoLine(m.lines.length)};
}

export function newContour(m: Field, ring = false): FieldEdit {
  const {width: w, height: h} = m;
  const n = m.lines.length;
  if (ring) return nextContour(m, contourRing({x: w * 0.49, y: h * 0.49}, w * 0.25, h * 0.23), true);
  const y = h * (0.12 + 0.13 * (n % 7));
  return nextContour(m, [
    {x: 0, y},
    {x: w * 0.26, y: y - h * 0.06},
    {x: w * 0.74, y: y + h * 0.065},
    {x: w, y},
  ]);
}

export function contourBounds(q: ContourLine) {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of q.knots) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return {x: (minX + maxX) / 2, y: (minY + maxY) / 2, width: maxX - minX, height: maxY - minY};
}
export function scaleContour(q: ContourLine, sx: number, sy = sx, center: Point = contourBounds(q)): CurveKnot[] {
  const delta = (v: Point) => ({x: fix(v.x * sx), y: fix(v.y * sy)});
  return q.knots.map((p) => ({
    ...p,
    ...move(center, (p.x - center.x) * sx, (p.y - center.y) * sy),
    ...(p.in && {in: delta(p.in)}),
    ...(p.out && {out: delta(p.out)}),
  }));
}
export const translateContour = (q: ContourLine, dx: number, dy: number) =>
  q.knots.map((p) => ({...p, ...move(p, dx, dy)}));
export function duplicateContours(m: Field, indices: number[], step = true) {
  const lines = m.lines.slice(),
    keys: string[] = [];
  for (const i of new Set(indices)) {
    const old = m.lines[i];
    if (!old) continue;
    const fs = old.fontSize ?? m.fontSize ?? 20;
    const {width, height, x, y} = contourBounds(old);
    const vertical = height > width;
    const forward = vertical ? x / m.width < 0.7 : y / m.height < 0.7;
    const gap = (forward ? 1 : -1) * fs * 1.8;
    const factor = clamp(1 - (2.9 * fs) / Math.max(1, Math.min(width, height)), 0.52, 0.85);
    const knots =
      step && old.closed ? scaleContour(old, factor) : translateContour(old, vertical ? gap : 0, vertical ? 0 : gap);
    const q = {...old, id: unused(lines), knots};
    delete q.gridLevel;
    if (step && old.value) q.value = nextValue(old.value, m.interval);
    keys.push(isoLine(lines.length));
    lines.push(q);
  }
  return {next: {...m, lines}, key: keys.at(-1) ?? "", keys};
}

/** A knot split must not change the old curve or the printed position of
 * a station. Freeze just the two auto-tangents that depend on the new knot. */
export function insertContourPoint(m: Field, i: number, at: number, snapRadius = 0): FieldEdit {
  const line = fieldLine(m, m.lines[i]),
    {q, knots, ruler} = line;
  const {i: k, t} = ruler.find(at),
    n = knots.length;
  if (snapRadius > 0) {
    const p = ruler.at(at),
      next = (k + 1) % n;
    const dist = (j: number) => Math.hypot(p.x - knots[j].x, p.y - knots[j].y);
    const index = dist(k) <= dist(next) ? k : next;
    if (dist(index) <= snapRadius) return {next: m, key: isoKnot(i, index)};
  }
  if (t < 0.0001 || t > 0.9999) return {next: m, key: isoKnot(i, (k + (t > 0.5 ? 1 : 0)) % n)};
  const cut = splitSegment(q.closed ? [...knots, knots[0]] : knots, k, t);
  const edited = q.knots.slice();
  edited[k] = cut[k];
  edited[(k + 1) % n] = cut[k + 2];
  edited.splice(k + 1, 0, cut[k + 1]);
  return {next: replaceLine(m, i, {...q, knots: edited}), key: isoKnot(i, k + 1)};
}
export function changeKnot(m: Field, i: number, j: number, smooth: boolean): Field {
  const q = m.lines[i],
    knots = q.knots.slice(),
    p = knots[j];
  knots[j] = smooth ? {x: p.x, y: p.y} : {x: p.x, y: p.y, smooth: false};
  if (smooth && q.smooth === false) knots[j] = roundedPath(knots, q.closed)[j];
  return replaceLine(m, i, {...q, knots});
}

export function nearestLine(g: FieldLayout, p: Point) {
  let best: (ReturnType<(typeof g.lines)[number]["ruler"]["nearest"]> & {iLine: number; line: string}) | undefined;
  for (const [iLine, l] of g.lines.entries()) {
    const hit = l.ruler.nearest(p);
    if (!best || hit.distance < best.distance) best = {...hit, iLine, line: l.q.id};
  }
  return best;
}
export function siteLocation(g: FieldLayout, p: Point, tolerance: number, current?: SiteLocation): SiteLocation {
  if (current && "line" in current) {
    const line = g.lines.find((v) => v.q.id === current.line);
    if (line) return {line: current.line, at: fix(line.ruler.nearest(p).at)};
  }
  if (tolerance > 0) {
    const hit = nearestLine(g, p);
    if (hit && hit.distance <= tolerance) return {line: hit.line, at: fix(hit.at)};
  }
  return move(p, 0, 0);
}
export function addContourSite(m: Field, position: SiteLocation): FieldEdit {
  const sites = m.stations ?? [],
    id = unused([...sites, ...(m.areas ?? [])], true);
  const s = {id, position, label: {text: id, dx: 0, dy: -fix((m.fontSize ?? 20) * 0.88)}};
  return {key: isoSite(sites.length), next: {...m, stations: [...sites, s]}};
}

/** Place a new value on a straighter, less crowded stretch. */
export function clearestLabel(m: Field, q: ContourLine) {
  const {ruler, fs} = fieldLine(m, q);
  const sites = m.stations?.length ? fieldLayout(m).sites : [];
  let score = -Infinity,
    best = 0.5;
  for (let k = 1; k < 40; k++) {
    const f = k / 40,
      p = ruler.at(f);
    let gap = Math.min(p.x, p.y, m.width - p.x, m.height - p.y);
    for (const other of q.labels ?? []) gap = Math.min(gap, Math.abs(other - f) * ruler.length * 0.44);
    for (const s of sites) gap = Math.min(gap, Math.hypot(p.x - s.x, p.y - s.y) * 0.5);
    const cost =
      Math.min(gap / fs, 2.2) - 0.4 * Math.abs(Math.sin((p.angle * Math.PI) / 180)) - Math.abs(f - 0.5) * 0.2;
    if (cost > score) {
      score = cost;
      best = f;
    }
  }
  return best;
}
export function addContourValue(m: Field, i: number, at?: number): FieldEdit {
  const q = m.lines[i];
  const value = q.value || nextValue(m.lines[i - 1]?.value, m.interval);
  const labels = q.value ? [...labelsOf(q)] : [];
  const f = at ?? clearestLabel(m, {...q, value, labels});
  let j = labels.findIndex((v) => Math.abs(v - f) < 0.0001);
  if (j < 0) {
    j = labels.length;
    labels.push(fix(f));
  }
  return {next: replaceLine(m, i, {...q, value, labels}), key: isoValue(i, j)};
}
