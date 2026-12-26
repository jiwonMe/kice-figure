import { t as tr } from "../../i18n/index.js";
import {closestPoint, closeTo, crossings, type Edge} from "../../graphics/snap/edges.js";
import type {Boundary} from "../../graphics/snap/pick.js";
import {axisPath} from "../axes.js";
import {coordinates, length} from "../coordinates.js";
import {linkedPoints} from "../dependencies.js";
import {isDeletedDragSetting} from "../motion/drag-settings.js";
import {pointT} from "../motion/path.js";
import {formatRow, isFree, pathKinds, type Source} from "../source.js";
import type {Vec} from "../types.js";
import type {View} from "./boundaries.js";

export type Attachment =
  | {kind: "Intersect"; paths: [string, string]; index: number}
  | {kind: "PointOnPath"; paths: [string]; t: number}
  | {kind: "FreePoint"; paths: []; at: Vec};
export type LinkQuery = {
  id: string;
  at: Vec;
  tolerance: number;
  pairs: [string, string][];
  paths: {id: string; t: number}[];
  detach: boolean;
};

export function canConnect(s: Source, id: string) {
  const row = s.byId.get(id);
  if (!row || row.section !== "objects" || row.bracket) return false;
  if (
    !isFree(row) &&
    !(row.kind === "PointOnPath" && row.positional.length === 1 && Number.isFinite(+row.fields.t)) &&
    !(row.kind === "Intersect" && row.positional.length === 2 && /^\d+$/.test(row.fields.index ?? "0"))
  )
    return false;
  if (
    Object.keys(row.fields).some(
      (k) => !(k === "index" && row.kind === "Intersect") && !(k === "t" && row.kind === "PointOnPath"),
    )
  )
    return false;
  // Don't replace a variable, a solver input or an explicit drag/hold
  // setting. These are separate controls with their own release commands.
  const ids = new Set([id]);
  if (
    s.lines.some(
      (line) =>
        isDeletedDragSetting(line, ids) ||
        (/^\s*#\s*drag\b/.test(line) && line.match(/[a-zA-Z_]\w*(?=\.)/g)?.includes(id)),
    )
  )
    return false;
  return !s.rows.some(
    (q) => q.section === "constraints" && q.positional.some((p) => p.match(/[a-zA-Z_]\w*/g)?.includes(id)),
  );
}

/** Locate actual contacts on the point's current sheet. A snap across
 * layers is positional only: those other marks aren't ClassGeo objects. */
export function linkQuery(s: Source, v: View, id: string, z: number, targets: () => Boundary[]): LinkQuery | undefined {
  const {frame, points} = v.inspection;
  const p = points[id],
    row = s.byId.get(id);
  if (!frame || !row || !p || !canConnect(s, id)) return;
  const c = coordinates(frame, v.scene);
  // A graph is printed as short chords in paper units. Zooming in must
  // not discard a contact over rounding in that fixed print geometry.
  // At 1000% the 0.02-unit floor is still just 0.2 screen pixels.
  const tolerance = Math.max(0.000001, Math.max(0.02, Math.min(0.12 / z, 0.16)) / c.scale);
  const epsilon = tolerance * c.scale;
  const result: LinkQuery = {id, at: c.world(p), tolerance, pairs: [], paths: [], detach: row.kind !== "FreePoint"};
  const intersection = row.kind === "Intersect";
  const on: {id: string; edges: Edge[]}[] = [];
  for (const target of targets()) {
    const axis = target.kind === "axis" && axisPath(s, target.id);
    if (intersection && !row.positional.includes(axis ? axis.expression : target.id)) continue;
    const q = s.byId.get(target.id);
    if (!axis && (!q || !pathKinds.has(q.kind))) continue;
    const edges = target.edges.filter((e) => closeTo(e, p, epsilon) && length(closestPoint(e, p), p) <= epsilon);
    if (!edges.length || linkedPoints(s, [target.id]).includes(id)) continue;
    on.push({id: target.id, edges});
  }
  const parent = row.kind === "PointOnPath" ? row.positional[0] : undefined;
  if (parent) on.sort((a, b) => Number(b.id === parent) - Number(a.id === parent));
  // A point already constrained to a curve can acquire a second path;
  // never trade its original parent for an unrelated crossing.
  for (const [i, a] of on.entries()) {
    if (parent && a.id !== parent) continue;
    if (!parent && s.byId.has(a.id) && result.paths.length < 6) {
      const t = pointT(s.byId.get(a.id)!, v.inspection, c, p);
      if (Number.isFinite(t)) result.paths.push({id: a.id, t});
    }
    if (intersection) continue;
    for (const b of on.slice(i + 1)) {
      if (result.pairs.length >= 6) break;
      if (a.edges.some((x) => b.edges.some((y) => crossings(x, y).some((q) => length(q, p) <= epsilon))))
        result.pairs.push([a.id, b.id]);
    }
  }
  if (result.pairs.length || result.paths.length || result.detach) return result;
}

export function attachPoint(s: Source, id: string, link: Attachment) {
  const row = s.byId.get(id);
  if (!row || !canConnect(s, id)) throw Error(tr('점의 작도식과 이동 기준을 확인하세요.'));
  if (
    link.paths.length &&
    (new Set(link.paths).size !== link.paths.length ||
      link.paths.some(
        (q) => !pathKinds.has(s.byId.get(q)?.kind ?? "") && !(link.kind === "Intersect" && axisPath(s, q)),
      ) ||
      linkedPoints(s, link.paths).includes(id))
  )
    throw Error(tr('이 점을 기준으로 그린 경로에는 연결할 수 없습니다.'));
  const args =
    link.kind === "FreePoint"
      ? [String(link.at.x), String(link.at.y)]
      : link.paths.map((key) => axisPath(s, key)?.expression ?? key);
  const fields =
    link.kind === "Intersect" ? {index: String(link.index)} : link.kind === "PointOnPath" ? {t: String(link.t)} : {};
  const lines = s.lines.slice();
  lines[row.index] = formatRow({...row, kind: link.kind, fields: {}}, fields, args);
  return lines.join("\n");
}
