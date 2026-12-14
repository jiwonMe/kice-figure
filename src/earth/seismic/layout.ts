import {between, offsetPoint} from "../../graphics/diagram-vector.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";
import type {SeismicMapMark, SeismicSectionMark} from "./types.js";
import {withTextOrigin} from "../../print/text-source.js";
import {candidates, dimension, quantity, rim, section, study} from "./geometry.js";

export type Caption = {
  at: Point;
  value: OffsetLabel;
  path: (string | number)[];
  dx: number;
  dy: number;
  title: string;
  surface?: number;
  field?: boolean;
};
export function mapCaptions(m: SeismicMapMark) {
  const list: Caption[] = [];
  const fs = m.fontSize ?? 21;
  const g = study(m);
  for (const [i, s] of m.stations.entries()) {
    const root = ["stations", i];
    const title = s.id + " 관측소";
    if (s.label)
      list.push({
        at: s,
        value: s.label,
        path: [...root, "label"],
        dx: fs * 0.82,
        dy: 0,
        title,
        surface: m.dotRadius ?? fs * 0.18,
      });
    if (!s.distance) continue;
    const edge = rim(s, m.kmScale);
    const expand = (v: OffsetLabel) =>
      withTextOrigin(v, {
        ...v,
        text: quantity(v.text, s.distance, undefined, g?.stations.includes(s) ? g.depth : undefined),
      });
    if (s.ringLabel) {
      const to = offsetPoint(edge, s.bearing ?? 45, fs * 0.76);
      list.push({
        at: edge,
        value: expand(s.ringLabel),
        path: [...root, "ringLabel"],
        dx: to.x - edge.x,
        dy: to.y - edge.y,
        title: s.id + " 원",
      });
    }
    if (s.measure?.label)
      list.push({
        at: dimension(s, edge, s.measure.bend ?? -fs * 0.75).label,
        value: expand(s.measure.label),
        path: [...root, "measure", "label"],
        dx: 0,
        dy: 0,
        title: s.id + " 거리",
      });
  }
  const c = m.construction;
  if (c && g?.point) {
    if (c.label)
      list.push({
        at: g.point,
        value: withTextOrigin(c.label, {...c.label, text: quantity(c.label.text, undefined, undefined, g.depth)}),
        path: ["construction", "label"],
        dx: 0,
        dy: -fs * 0.85,
        title: g.stations.length === 2 ? "교점" : "진앙",
        surface: m.dotRadius ?? fs * 0.18,
      });
    if (g.stations.length === 2 && c.foot)
      list.push({
        at: g.pair.foot,
        value: c.foot,
        path: ["construction", "foot"],
        dx: fs * 0.62,
        dy: fs * 0.58,
        title: "수선의 발",
      });
  }
  const both = candidates(m);
  if (m.candidates && both) {
    const z = m.candidates;
    both.ends.forEach((end, i) => {
      const tag = z.labels?.[i],
        note = z.notes?.[i],
        title = i ? "두 번째 후보" : "첫 번째 후보";
      if (tag)
        list.push({
          at: end,
          value: tag,
          path: ["candidates", "labels", i],
          dx: fs * 0.83,
          dy: (i ? 1 : -1) * fs * 0.6,
          title,
        });
      if (note)
        list.push({
          at: between(both.s, end),
          value: withTextOrigin(note, {...note, text: quantity(note.text, z.distance)}),
          path: ["candidates", "notes", i],
          dx: fs * 1.55,
          dy: 0,
          title: title + " 거리",
        });
    });
  }
  return list;
}
export function sectionCaptions(m: SeismicSectionMark) {
  const g = section(m),
    fs = m.fontSize ?? 21;
  const list: Caption[] = [];
  const add = (
    v: OffsetLabel | undefined,
    key: string,
    at: Point,
    dx: number,
    dy: number,
    title: string,
    field = false,
  ) => {
    if (v)
      list.push({
        at,
        dx,
        dy,
        title,
        field,
        path: key === "measure" ? [key, "label"] : [key],
        value: withTextOrigin(v, {...v, text: quantity(v.text, m.distance, m.angle, g.depth)}),
      });
  };
  add(m.measure?.label, "measure", g.arc.label, 0, 0, "진원 거리", true);
  add(m.sourceLabel, "sourceLabel", g.source, 0, fs * 1.28, "진원");
  add(m.stationLabel, "stationLabel", g.station, 0, -g.house * 0.84 - fs * 0.72, "관측소");
  add(m.groundLabel, "groundLabel", g.ground, -g.sign * fs * 1.52, -fs * 0.78, "지표면");
  add(m.depthLabel, "depthLabel", g.depthSide, 0, fs * 0.92, "깊이");
  add(m.angleLabel, "angleLabel", g.angleMid, g.sign * fs * 1.54, -fs * 1.32, "각도");
  return list;
}
