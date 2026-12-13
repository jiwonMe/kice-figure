import type {RuleEncodeEntry, RuleMark} from "vega";
import type {FigureMark, IntervalGuideMark, PlotBounds} from "../types.js";
import {bandPosition} from "../workspace/positions.js";
import {plotValueRef} from "./plot.js";

export function intervalGuide(mark: IntervalGuideMark, target: FigureMark | undefined,
  plot: Required<PlotBounds>, path: string): RuleMark[] {
  if (target?.type !== "interval") {
    throw new TypeError(path + ".target must name an interval in the same group");
  }
  const vertical = target.orient === "vertical";
  const edge = mark.orient ?? (vertical ? "left" : "bottom");
  if (vertical !== (edge === "left" || edge === "right")) {
    throw new TypeError(path + ".orient must select a side parallel to the value axis of the target");
  }
  const near = edge === "left" || edge === "top";
  const axis = vertical ? "x" : "y";
  const endpoint = mark.at === "start" ? target.extent.from : target.extent.to;
  const base: RuleEncodeEntry = {
    [vertical ? "y" : "x"]: {scale: target.extent.scale, ...endpoint},
    ...(mark.stroke && {stroke: {value: mark.stroke}}),
    ...(mark.strokeWidth !== undefined && {strokeWidth: {value: mark.strokeWidth}})
  };
  const atEdge = (inset: number) => plotValueRef({plot: edge, offset: near ? inset : -inset}, plot);
  const line: RuleMark = {
    type: "rule", ...(mark.name && {name: mark.name}), from: target.from,
    encode: {update: {
      ...base, [axis]: atEdge(mark.gap ?? 0), [axis + "2"]: bandPosition(target.band, near ? 0 : 1),
      ...(mark.strokeDash && {strokeDash: {value: mark.strokeDash}}),
      ...(mark.strokeDashOffset !== undefined && {strokeDashOffset: {value: mark.strokeDashOffset}})
    }}
  };
  if (!mark.tick) return [line];
  const tick: RuleMark = {
    type: "rule", from: target.from, encode: {update: {
      ...base, [axis]: atEdge(0), [axis + "2"]: atEdge(mark.tick.size),
      ...(mark.tick.strokeWidth !== undefined && {strokeWidth: {value: mark.tick.strokeWidth}})
    }}
  };
  return [line, tick];
}
