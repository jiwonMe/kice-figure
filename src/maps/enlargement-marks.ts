import type {Mark, GroupMark} from "vega";
import type {WorldMapMark} from "./world-types.js";
import {detailLinks, detailMap, visibleSource, type DetailBox} from "./world-enlargement.js";
import {onGlobe} from "./world-projection.js";
const val = <const T>(value: T) => ({value});
const bounds = (b: DetailBox) => ({x: val(b.x), y: val(b.y), width: val(b.width), height: val(b.height)});

export function enlargementMarks(m: WorldMapMark, render: (map: WorldMapMark) => GroupMark) {
  const lines: Mark[] = [],
    panels: Mark[] = [];
  const color = val(m.stroke ?? "#111111");
  for (const q of m.enlargements ?? []) {
    if (!onGlobe(m, q.lon, q.lat)) continue;
    const view = detailMap(m, q);
    if (!Number.isFinite(view.equator + (view.offsetX ?? 0))) continue;
    const sw = q.strokeWidth ?? 0.9;
    const pen = {stroke: color, strokeWidth: val(sw), fill: val("transparent")};
    const source = visibleSource(m, q);
    if (source && q.sourceFrame !== false) lines.push({type: "rect", encode: {update: {...bounds(source), ...pen}}});
    if (source && q.links !== "none")
      for (const {x, y, x2, y2} of detailLinks(source, q)) {
        lines.push({
          type: "rule",
          encode: {
            update: {
              x: val(x),
              y: val(y),
              x2: val(x2),
              y2: val(y2),
              stroke: color,
              strokeWidth: val(sw),
              ...(q.links !== "line" && {strokeDash: val<number[]>(q.dash ?? [sw * 5, sw * 3])}),
            },
          },
        });
      }
    const frame = bounds(q);
    panels.push(
      // Vega clips a group in its parent's coordinates. Translate the outer
      // group before establishing the local clip for the enlarged map.
      {
        type: "group",
        clip: false,
        encode: {update: frame},
        marks: [
          {
            type: "group",
            clip: true,
            encode: {update: {width: frame.width, height: frame.height}},
            marks: render(view).marks ?? [],
          },
        ],
      },
      {type: "rect", encode: {update: {...frame, ...pen}}},
    );
  }
  return [...lines, ...panels];
}
