import { t as tr } from "../../i18n/index.js";
import {studyLayout} from "../../graphics/study-area.js";
import {curveRuler, roundedPath} from "../../graphics/curve-ruler.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {printLabelWidth} from "../../print/typography.js";
import type {IsolineMapMark as Field, ContourLine} from "./types.js";
import {northLayout} from "./keys.js";

export const labelsOf = (line: ContourLine) => line.labels ?? [0.5];

export function fieldLine(m: Field, q: ContourLine) {
  const knots = q.smooth === false ? q.knots : roundedPath(q.knots, q.closed);
  const ruler = curveRuler(knots, q.closed);
  const fs = q.fontSize ?? m.fontSize ?? 20;
  const sw = q.strokeWidth ?? m.strokeWidth ?? 1.25;
  const text = q.value ?? "";
  const width = printLabelWidth(text, fs),
    height = fs * 0.79,
    gap = m.gap ?? fs * 0.1;
  const follow = q.follow ?? (q.angle == null && (m.follow ?? true));
  const labels = (text ? labelsOf(q) : []).map((at) => {
    const p = ruler.at(at);
    const angle = follow ? ((p.angle + 270) % 180) - 90 : (q.angle ?? 0);
    return {x: p.x + (q.dx ?? 0), y: p.y + (q.dy ?? 0), angle, at, width, height};
  });
  const ink = ruler.visible(labels, gap);
  return {q, ruler, knots, ink, labels, fs, sw, follow, text};
}
export type LineLayout = ReturnType<typeof fieldLine>;
export function fieldLayout(m: Field) {
  const lines = m.lines.map((s) => fieldLine(m, s));
  const byId = new Map(lines.map((l) => [l.q.id, l]));
  const fs = m.fontSize ?? 20,
    sw = m.strokeWidth ?? 1.25;
  if (byId.size !== lines.length) throw Error(tr('등치선 이름이 중복됩니다.'));
  const sites = (m.stations ?? []).map((s) => {
    const p = s.position;
    const loc: Point | undefined = "line" in p ? byId.get(p.line)?.ruler.at(p.at) : p;
    if (!loc) throw Error(tr('{0} 지점에 연결된 등치선이 없습니다.', s.id));
    return {s, x: loc.x, y: loc.y, radius: s.radius ?? fs * 0.18};
  });
  if (new Set(sites.map(({s}) => s.id)).size !== sites.length) throw Error(tr('관측 지점 이름이 중복됩니다.'));
  const north = m.north && northLayout(m.north, m);
  return {fs, sw, lines, sites, north, bar: m.scaleBar, study: studyLayout(m.areas ?? [], fs)};
}
export type FieldLayout = ReturnType<typeof fieldLayout>;

/** Fall lines follow the local normal. Reversing the knots of a closed
 * depression must not turn it into a hill. */
export function hachurePath({q, knots, ruler, ink}: LineLayout) {
  const v = q.hachures;
  if (!v || !ruler.length) return "";
  const n = Math.min(1600, Math.max(1, Math.round(ruler.length / v.spacing)));
  const area = knots.reduce((t, a, i) => {
    const b = knots[(i + 1) % knots.length];
    return t + a.x * b.y - a.y * b.x;
  }, 0);
  const size = (q.closed && area < 0 ? -1 : 1) * (v.reverse ? -1 : 1) * v.length;
  let path = "";
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    if (!ink.some((a) => t > a.start && t < a.end)) continue;
    const p = ruler.at(t);
    const theta = ((p.angle + 90) * Math.PI) / 180;
    path += "M" + p.x + "," + p.y + "l" + size * Math.cos(theta) + "," + size * Math.sin(theta);
  }
  return path;
}
