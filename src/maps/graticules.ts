import type {Mark} from "vega";
import {bindText} from "../print/text-source.js";
import {graticuleLayout} from "./graticule-layout.js";
import {geographicInk} from "./world-water.js";
import type {WorldMapMark} from "./world-types.js";

const val = <const T>(value: T) => ({value});
export function graticuleMarks(m: WorldMapMark) {
  const lines: Mark[] = [],
    labels: Mark[] = [];
  for (const {g, fs, text, font, label, linePath, tickPath} of graticuleLayout(m)) {
    if (linePath) lines.push(geographicInk(linePath, g, "#222222", 0.85));
    if (tickPath) lines.push(geographicInk(tickPath, {...g, dash: undefined}, "#222222", 0.85));
    if (!text) continue;
    const start = labels.length;
    const halo = g.haloWidth ?? fs * 0.2;
    const update = {
      x: val(label.x),
      y: val(label.y),
      text: val(text),
      ...(label.angle && {angle: val(label.angle)}),
      align: val("center"),
      baseline: val("middle"),
      font: val(font),
      fontSize: val(fs),
      fill: val(g.stroke ?? "#111111"),
    };
    if (halo)
      labels.push({
        type: "text",
        encode: {update: {...update, stroke: val("white"), strokeWidth: val(halo), strokeJoin: val("round")}},
      });
    labels.push({type: "text", encode: {update}});
    bindText(labels, start, g, "label");
  }
  return {lines, labels};
}
