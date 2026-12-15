import {captionFace, lineStep, type MapCaptionStyle} from "./caption-style.js";
import type {MapRegion} from "./map-regions.js";
import {printLabelWidth} from "../print/typography.js";
import {landings} from "./map-landings.js";

export function extent(text: string, size: number, style: MapCaptionStyle = {}, angle = 0) {
  const lines = text.split("\n");
  const width = Math.max(
    ...lines.map((line) =>
      Math.max(
        printLabelWidth(line, size, captionFace(style)),
        Array.from(line).reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 0.94 : 0.54), 0) * size,
      ),
    ),
  );
  const w = Math.max(width, 0.6 * size) + size * 0.22;
  const h = (lines.length - 1) * lineStep(style, size) + 1.15 * size;
  if (!angle) return {width: w, height: h};
  const a = (angle * Math.PI) / 180,
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  return {width: w * c + h * s, height: h * c + w * s};
}

export type Direction = {x: number; y: number};
type Segment = [Direction, Direction];

/** The line index is 1-based in the file and the inspector. When the caption
 * is shortened, or the label has moved directly above its target, fall back
 * to the full block rather than drawing through text. */
function sideLine(row: MapRegion, base: Direction, size: number) {
  if (!row.label || !row.leaderLine) return;
  const lines = row.label.split("\n");
  const i = row.leaderLine - 1;
  if (lines.length < 2 || !lines[i]?.trim()) return;
  const dx = row.dx ?? 0;
  const dir = {x: -Math.sign(dx), y: 0};
  const gap = Math.max(size * 0.11, (row.haloWidth ?? 0) * 0.5);
  const offset = Math.max(printLabelWidth(lines[i], size, captionFace(row)) * 0.5, size * 0.29) + gap;
  const limit = Math.abs(dx) - offset - (row.radius ?? 0);
  if (limit <= 0) return;
  const edge = {
    x: base.x + dx + dir.x * offset,
    y: base.y + (row.dy ?? 0) + (i - (lines.length - 1) * 0.5) * lineStep(row, size),
  };
  return {horizontal: true, dir, edge, limit};
}
function blockSide(row: MapRegion, base: Direction, size: number, label: string) {
  const {width, height} = extent(label, size, row);
  const dx = row.dx ?? 0,
    dy = row.dy ?? 0;
  const xRoom = Math.abs(dx) - width / 2,
    yRoom = Math.abs(dy) - height / 2;
  const horizontal = xRoom > 0 && (yRoom <= 0 || Math.abs(dx) >= Math.abs(dy));
  const dir = {x: horizontal ? -Math.sign(dx) : 0, y: horizontal ? 0 : -Math.sign(dy)};
  const length = (horizontal ? width : height) * 0.5 + size * 0.08;
  const edge = {x: base.x + dx + dir.x * length, y: base.y + dy + dir.y * length};
  const limit = Math.max(0, (horizontal ? xRoom : yRoom) - size * 0.08 - (row.radius ?? 0));
  return {horizontal, dir, edge, limit};
}

export function bareLeader(row: MapRegion) {
  return !!row.leaderOnly && row.leader && row.leaderStyle === "fork" && !row.card;
}

/** Only one member owns the visible caption. Hidden per-region names are
 * retained so detaching a group restores the original labels. */
export function hubCaption(row: MapRegion, fs: number) {
  const hub = bareLeader(row) && row.leaderHub;
  if (!hub) return;
  const label = hub.label ?? "",
    size = row.fontSize ?? fs;
  const dx = hub.dx ?? 0,
    dy = hub.dy ?? -size * 0.85;
  const x = hub.x + dx,
    y = hub.y + dy;
  const {width, height} = extent(label, size, row);
  return {label, x, y, dx, dy, box: {x: x - width / 2, y: y - height / 2, width, height}};
}

export function junctionKey(row: MapRegion) {
  const p = bareLeader(row) && row.leaderHub;
  return p ? p.x + "," + p.y : undefined;
}
export function leaderJoint(row: MapRegion, base: Direction, defaultSize: number) {
  if (bareLeader(row)) {
    const elbow = row.leaderHub ?? {x: base.x + (row.dx ?? 0), y: base.y + (row.dy ?? 0)};
    const x = elbow.x - base.x,
      y = elbow.y - base.y;
    return {horizontal: Math.abs(x) > Math.abs(y), dir: {x: -x, y: -y}, edge: elbow, elbow, run: 0, limit: 0};
  }
  if (!row.leader || !row.label || row.card || !row.leaderStyle || row.leaderStyle === "straight") return;
  const size = row.fontSize ?? defaultSize;
  const {horizontal, dir, edge, limit} = sideLine(row, base, size) ?? blockSide(row, base, size, row.label);
  const run = Math.min(limit, row.leaderRun ?? (row.leaderStyle === "fork" ? 0 : limit * 0.52));
  if (!limit) return;
  const elbow = {x: edge.x + run * dir.x, y: edge.y + run * dir.y};
  return {horizontal, dir, edge, elbow, run, limit};
}
function toRim(start: Direction, center: Direction, radius: number): Direction {
  const dx = start.x - center.x,
    dy = start.y - center.y;
  const k = Math.min(1, radius / Math.max(0.001, Math.hypot(dx, dy)));
  return {x: center.x + k * dx, y: center.y + k * dy};
}
export function singleTip(row: MapRegion, origin: Direction, shape: string) {
  if (!shape || !row.leaderTips?.[0] || row.leaderStyle === "fork" || row.radius) return origin;
  return landings(shape, row.leaderTips)[0] ?? origin;
}
export function visibleTips(row: MapRegion, origin: Direction, shape: string, size: number) {
  if (!row.leader || row.card || !shape) return [];
  if (row.leaderStyle === "fork") {
    if (!leaderJoint(row, origin, size)) return [];
    return landings(shape, row.leaderTips).slice(0, row.leaderCount ?? 2);
  }
  if (!row.label || row.radius || Math.hypot(row.dx ?? 0, row.dy ?? 0) < size * 0.6) return [];
  return [singleTip(row, origin, shape)];
}
export function leaderSegments(row: MapRegion, origin: Direction, fs: number, d: string) {
  const joint = leaderJoint(row, origin, fs);
  const tip = singleTip(row, origin, d);
  if (!joint) {
    if (!row.leader || row.card) return;
    const at = sideLine(row, origin, row.fontSize ?? fs);
    if (!at) return;
    return [[at.edge, toRim(at.edge, tip, row.radius ?? 0)]] as Segment[];
  }
  const targets = row.leaderStyle === "fork" && d ? landings(d, row.leaderTips).slice(0, row.leaderCount ?? 2) : [];
  const segments: Segment[] = [];
  if (joint.run > 0) segments.push([joint.edge, joint.elbow]);
  if (targets.length) {
    for (const p of targets) segments.push([joint.elbow, p]);
  } else segments.push([joint.elbow, toRim(joint.elbow, tip, row.radius ?? 0)]);
  return segments;
}
