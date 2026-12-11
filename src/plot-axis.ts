import type {Config, Mark, RuleMark} from "vega";
import {plotValueRef} from "./plot.js";
import {arrowhead} from "./print-marks.js";
import type {PlotAxisMark, PlotBounds, PlotPosition} from "./types.js";

export function plotAxis(mark: PlotAxisMark, plot: Required<PlotBounds>, config: Config = {}): Mark[] {
  const horizontal = mark.orient === "top" || mark.orient === "bottom";
  const sides = {top: config.axisTop, bottom: config.axisBottom, left: config.axisLeft, right: config.axisRight};
  const settings = {...config.axis, ...(horizontal ? config.axisX : config.axisY), ...sides[mark.orient]};
  const color = mark.stroke ?? (settings.domainColor === undefined ? "black" : settings.domainColor);
  const stroke = typeof color === "string" || color === null ? {value: color} : color;
  const width = mark.strokeWidth ?? settings.domainWidth ?? 1;
  const direction = horizontal ? 1 : -1;
  const start: PlotPosition = {plot: horizontal ? "left" : "bottom", offset: -direction * (mark.extend?.start ?? 0)};
  const extension = mark.extend?.end ?? 0;
  const endOffset = direction * extension;
  const tip: PlotPosition = {plot: horizontal ? "right" : "top", offset: endOffset};
  const outward = mark.orient === "left" || mark.orient === "top" ? -1 : 1;
  const cross: PlotPosition = {plot: mark.orient, offset: outward * (mark.offset ?? 0)};
  const arrow = typeof mark.arrow === "object" ? mark.arrow : {};
  const length = arrow.length ?? 15;
  // Keep the shaft up to the plot boundary. Within an outward extension, join
  // it inside the solid part of the head, just ahead of the 80%-length notch.
  const inset = Math.min(length * 0.6, Math.max(0, extension));
  const end = mark.arrow ? {...tip, offset: endOffset - direction * inset} : tip;
  const [first, last, fixed] = [start, end, cross].map(p => plotValueRef(p, plot));
  const rule: RuleMark = {
    type: "rule", ...(mark.name && {name: mark.name}), encode: {update: {
      ...(horizontal ? {x: first, x2: last, y: fixed} : {x: fixed, y: last, y2: first}),
      stroke, strokeWidth: typeof width === "number" ? {value: width} : width
    }}
  };
  if (!mark.arrow) return [rule];
  return [rule, arrowhead({
    type: "arrowhead", x: horizontal ? tip : cross, y: horizontal ? cross : tip,
    direction: horizontal ? "right" : "up", shape: "curved", width: 9,
    length, ...arrow
  }, plot, stroke)];
}
