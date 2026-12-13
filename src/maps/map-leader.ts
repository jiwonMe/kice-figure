import type {MapRegion} from "./map-regions.js";
import {printLabelWidth} from "../print/typography.js";
import {landings} from "./map-landings.js";

export function extent(text: string, size: number) {
  const lines = text.split("\n");
  const width = Math.max(
    ...lines.map((line) =>
      Math.max(
        printLabelWidth(line, size),
        Array.from(line).reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 0.94 : 0.54), 0) * size,
      ),
    ),
  );
  return {width: Math.max(width, 0.6 * size) + size * 0.22, height: (lines.length * 1.12 + 0.03) * size};
}

export type Direction = {x: number; y: number};
type Segment = [Direction, Direction];

export function leaderJoint(row: MapRegion, base: Direction, defaultSize: number) {
  if (!row.leader || !row.label || row.card || !row.leaderStyle || row.leaderStyle === "straight") return;
  const size = row.fontSize ?? defaultSize;
  const {width, height} = extent(row.label, size);
  const dx = row.dx ?? 0,
    dy = row.dy ?? 0;
  // A leader departs perpendicularly from a side, never through the label.
  const xRoom = Math.abs(dx) - width / 2,
    yRoom = Math.abs(dy) - height / 2;
  const horizontal = xRoom > 0 && (yRoom <= 0 || Math.abs(dx) >= Math.abs(dy));
  const dir = {x: horizontal ? -Math.sign(dx) : 0, y: horizontal ? 0 : -Math.sign(dy)};
  const length = (horizontal ? width : height) * 0.5 + size * 0.08;
  const edge = {x: base.x + dx + dir.x * length, y: base.y + dy + dir.y * length};
  const limit = Math.max(0, (horizontal ? xRoom : yRoom) - size * 0.08 - (row.radius ?? 0));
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
export function leaderSegments(row: MapRegion, origin: Direction, fs: number, d: string) {
  const joint = leaderJoint(row, origin, fs);
  if (!joint) return;
  const targets = row.leaderStyle === "fork" && d ? landings(d).slice(0, row.leaderCount ?? 2) : [];
  const segments: Segment[] = [];
  if (joint.run > 0) segments.push([joint.edge, joint.elbow]);
  if (targets.length) {
    for (const p of targets) segments.push([joint.elbow, p]);
  } else segments.push([joint.elbow, toRim(joint.elbow, origin, row.radius ?? 0)]);
  return segments;
}
