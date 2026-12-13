import type {Data, GroupMark, Mark} from "vega";
import type {PlotBounds, PointLinksMark} from "../types.js";
import {arrowhead} from "../print/print-marks.js";

export function pointLinks(mark: PointLinksMark, name: string, plot: Required<PlotBounds>): GroupMark {
  const {startGap = 0, endGap = 0, head = {}, stroke = "black", strokeWidth = 1.5} = mark;
  const headLength = head.length ?? 12;
  const available = `(datum.span - ${startGap + endGap})`;
  const fraction = `min(1, ${available} / ${headLength})`;
  const data: Data = {name, source: mark.target, transform: [
    {type: "project", fields: ["x", "y"]},
    {type: "window", ops: ["lead", "lead"], fields: ["x", "y"], params: [1, 1], as: ["nextX", "nextY"]},
    {type: "filter", expr: "isValid(datum.nextX) && isValid(datum.nextY)"},
    {type: "formula", expr: "hypot(datum.nextX - datum.x, datum.nextY - datum.y)", as: "span"},
    {type: "filter", expr: available + " > 0"},
    {type: "formula", expr: "(datum.nextX - datum.x) / datum.span", as: "ux"},
    {type: "formula", expr: "(datum.nextY - datum.y) / datum.span", as: "uy"}
  ]};
  const from = {data: name};
  function shifted(axis: "x" | "y", atEnd: boolean, distance: string) {
    const field = atEnd ? (axis === "x" ? "nextX" : "nextY") : axis;
    return {signal: `datum.${field} ${atEnd ? "-" : "+"} (${distance}) * datum.u${axis}`};
  }
  const arrow = arrowhead({
    type: "arrowhead", from, x: shifted("x", true, String(endGap)), y: shifted("y", true, String(endGap)),
    direction: {signal: "atan2(datum.ux, -datum.uy) * 180 / PI"}, fill: stroke,
    length: headLength, width: head.width ?? 9, shape: head.shape ?? "curved"
  }, plot);
  // Arrowhead's local symbol path has unit scale at size 4. On short links
  // shorten the entire head before computing the shaft's join inside the notch.
  if (arrow.type === "symbol") arrow.encode!.update!.size = {signal: `4 * pow(${fraction}, 2)`};
  const join = `${endGap} + ${headLength * 0.6} * ${fraction}`;
  const marks: Mark[] = [
    {type: "rule", from, encode: {update: {
      x: shifted("x", false, String(startGap)), y: shifted("y", false, String(startGap)),
      x2: shifted("x", true, join), y2: shifted("y", true, join),
      stroke: {value: stroke}, strokeWidth: {value: strokeWidth}
    }}}, arrow
  ];
  // Scene item data is available in this child scope after its target is parsed.
  return {type: "group", ...(mark.name && {name: mark.name}), data: [data], marks};
}
