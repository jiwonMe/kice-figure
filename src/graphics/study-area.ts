import { t } from "../i18n/index.js";
import {ellipsePath, polyline} from "./projected.js";
import type {DiagramPoint as Point} from "./diagram-types.js";
import type {DiagramPainter} from "./diagram.js";
import {printLabelWidth} from "../print/typography.js";

/** A comparison area on a geographic plate. The dashed boundary remains
 * independent of the contours under it. A letter may point to several rings. */
export interface StudyArea extends Point {
  id: string;
  rx: number;
  ry: number;
  angle?: number;
  strokeWidth?: number;
  /** A white margin on either side of the boundary. */
  haloWidth?: number;
  solid?: boolean;
  dash?: number[];
  /** Borrow another area's caption. Retain this one for a later split. */
  share?: string;
  /** Parametric angle on the ellipse in degrees. Omit for automatic attachment. */
  port?: number;
  label?: {
    text: string;
    dx?: number;
    dy?: number;
    fontSize?: number;
    haloWidth?: number;
    leader?: boolean;
    strokeWidth?: number;
    /** Branch point measured from the centre of the caption. */
    joint?: {dx: number; dy: number};
  };
}
const rad = (a: number) => (a * Math.PI) / 180;
export function studyRing(area: StudyArea, fs: number) {
  const {x, y, rx, ry} = area;
  const angle = area.angle ?? 0,
    c = Math.cos(rad(angle)),
    s = Math.sin(rad(angle));
  const pos = (u: number, v: number) => ({x: x + rx * u * c - ry * v * s, y: y + rx * u * s + ry * v * c});
  const param = (p: Point) => {
    const dx = p.x - x,
      dy = p.y - y;
    return {u: (dx * c + dy * s) / rx, v: (dy * c - dx * s) / ry};
  };
  const port = (a: number) => pos(Math.cos(rad(a)), Math.sin(rad(a)));
  function dock(p: Point) {
    const {u, v} = param(p),
      r = Math.hypot(u, v);
    if (r <= 1) return;
    return area.port == null ? pos(u / r, v / r) : port(area.port);
  }
  const a = area.strokeWidth ?? fs * 0.14;
  return {
    x,
    y,
    angle,
    area,
    d: ellipsePath(pos),
    pos,
    param,
    port,
    dock,
    width: 2 * Math.hypot(rx * c, ry * s),
    height: 2 * Math.hypot(rx * s, ry * c),
    stroke: a,
    halo: area.haloWidth ?? a * 0.48,
    dash: area.solid ? undefined : (area.dash ?? [a * 1.45, a * 0.76]),
  };
}

export function studyLayout(areas: StudyArea[], fs: number) {
  const index = new Map(areas.map((a, i) => [a.id, i]));
  if (index.size !== areas.length) throw Error(t('비교 구역의 이름이 중복됩니다.'));
  const rings = areas.map((a) => studyRing(a, fs));
  const groups = rings.map(() => [] as number[]);
  const hosts = areas.map(({share}, i) => {
    const k = share != null ? index.get(share) : i;
    if (k == null || areas[k].share != null) throw Error(t('구역 이름표는 같은 지도에서 독립된 구역과 연결하세요.'));
    groups[k].push(i);
    return k;
  });
  const leaders: {d: string; i: number; host: number; dock: Point; end: Point; sw: number}[] = [];
  const labels = areas.flatMap(({x, y, label, share}, i) => {
    if (!label?.text || share != null) return [];
    const size = label.fontSize ?? fs;
    const at = {x: x + (label.dx ?? 0), y: y + (label.dy ?? 0)};
    const width = printLabelWidth(label.text, size),
      height = size * 0.86;
    const members = groups[i];
    const group = members.length > 1;
    function attach(p: Point) {
      const dx = p.x - at.x,
        dy = p.y - at.y;
      const f = Math.min(
        (width / 2 + size * 0.1) / Math.max(Math.abs(dx), 1e-9),
        (height / 2 + size * 0.055) / Math.max(Math.abs(dy), 1e-9),
      );
      return f < 1 ? {x: at.x + f * dx, y: at.y + f * dy} : undefined;
    }
    const center = members.reduce(
      (c, k) => ({x: c.x + areas[k].x / members.length, y: c.y + areas[k].y / members.length}),
      {x: 0, y: 0},
    );
    const shared = label.joint
      ? {x: at.x + label.joint.dx, y: at.y + label.joint.dy}
      : group
        ? attach(center)
        : undefined;
    const sw = label.strokeWidth ?? size * 0.046;
    if (label.leader !== false) {
      for (const k of members) {
        const r = rings[k];
        const dock = r.dock(shared ?? at);
        if (!dock) continue;
        const end = shared ?? attach(dock);
        if (!end) continue;
        leaders.push({d: polyline(dock, end), i: k, host: i, dock, end, sw});
      }
      const last = shared && label.joint && attach(shared);
      if (last && shared) leaders.push({d: polyline(shared, last), i: -1, host: i, dock: shared, end: last, sw});
    }
    return [{...at, i, label, width, height, size, members, joint: shared}];
  });
  return {rings, labels, leaders, groups, hosts};
}
export type StudyLayout = ReturnType<typeof studyLayout>;
export function drawStudyAreas(p: DiagramPainter, {rings, labels, leaders}: StudyLayout) {
  for (const r of rings) {
    if (r.halo > 0) p.path(r.d, r.stroke + r.halo * 2, undefined, "white");
    p.path(r.d, r.stroke, undefined, "black", "butt", r.dash);
  }
  for (const {d, sw} of leaders) {
    p.path(d, sw * 2.8, undefined, "white");
    p.path(d, sw, undefined, "black");
  }
  for (const {x, y, label, size} of labels)
    p.text(x, y, label.text, {fontSize: size, haloWidth: label.haloWidth ?? size * 0.23}, label, "text");
}
