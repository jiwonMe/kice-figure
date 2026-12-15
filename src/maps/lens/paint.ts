import type {GroupMark, Mark} from "vega";
import type {KoreaMapMark} from "../korea-map.js";
import {lensSource, lensLinks, lensMap} from "./geometry.js";

const val = <T>(value: T) => ({value});
function circle(x: number, y: number, r: number) {
  return "M" + [x - r, y] + "a" + [r, r, 0, 1, 0, 2 * r, 0] + "a" + [r, r, 0, 1, 0, -2 * r, 0] + "Z";
}

export function lensMarks(m: KoreaMapMark, render: (map: KoreaMapMark) => GroupMark) {
  const lines: Mark[] = [],
    windows: Mark[] = [];
  const stroke = val(m.stroke ?? "#111111");
  for (const q of m.lenses ?? []) {
    const s = lensSource(m, q);
    const r = q.radius;
    const dash = q.dash?.length ? {strokeDash: val(q.dash)} : {};
    const frame = {...dash, stroke, strokeWidth: val(q.frameWidth ?? 1.1), fill: val("transparent")};
    if (s.visible) {
      if (q.sourceFrame !== false)
        lines.push({type: "path", encode: {update: {path: val(circle(s.x, s.y, s.radius)), ...frame}}});
      for (const l of lensLinks(s, q, q.links))
        lines.push({
          type: "rule",
          encode: {
            update: {
              x: val(l.x),
              y: val(l.y),
              x2: val(l.x2),
              y2: val(l.y2),
              stroke,
              strokeWidth: val(q.linkWidth ?? 0.85),
            },
          },
        });
    }
    const d = circle(r, r, r);
    const child = render(lensMap(m, q));
    windows.push({
      type: "group",
      encode: {update: {x: val(q.x - r), y: val(q.y - r), width: val(2 * r), height: val(2 * r)}},
      marks: [
        {type: "path", encode: {update: {path: val(d), fill: val("white")}}},
        {type: "group", clip: {path: {signal: JSON.stringify(d)}}, marks: [child]},
        {type: "path", encode: {update: {path: val(d), ...frame}}},
      ],
    });
  }
  return [...lines, ...windows];
}
