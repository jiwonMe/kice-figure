import {splitAccessPath, type Data, type LinearGradient, type Mark} from "vega";
import type {PlotBounds, TimelineMark} from "../types.js";

const q = JSON.stringify;
const shadedBand: LinearGradient = {gradient: "linear", x1: 0, x2: 0, y1: 0, y2: 1,
  stops: [{offset: 0, color: "#d2d2d2"}, {offset: 0.5, color: "#fdfdfd"}, {offset: 1, color: "#d8d8d8"}]};
const field = (path: string) => "datum" + splitAccessPath(path).map(key => "[" + q(key) + "]").join("");
export function timeline(mark: TimelineMark, plot: Required<PlotBounds>, allocate: (purpose: string) => string) {
  const edge = (p: keyof PlotBounds) => typeof plot[p] === "number" ? String(plot[p]) : "(" + plot[p].signal + ")";
  const fontSize = mark.fontSize ?? 18;
  const events = allocate("events"), gaps = allocate("periods");
  const index = allocate("order"), coord = allocate("position"), next = allocate("next"), label = allocate("eventText");
  const row = "datum[" + q(index) + "]";
  const count = `length(data(${q(mark.from.data)}))`;
  let x = `${edge("left")} + (${edge("right")} - ${edge("left")}) * (${row} - 0.5) / ${count}`;
  if (mark.x) x = "scale(" + q(mark.x.scale) + ", " + field(mark.x.field) + ")";
  if (mark.inset) {
    const start = `${edge("left")} + ${mark.inset.start}`, end = `${edge("right")} - ${mark.inset.end}`;
    x = `lerp([${start}, ${end}], ${count} > 1 ? (${row} - 1) / (${count} - 1) : 0.5)`;
  }
  const data: Data[] = [{name: events, source: mark.from.data, transform: [
    {type: "window", ops: ["row_number"], as: [index]},
    {type: "formula", expr: x, as: coord},
    {type: "formula", expr: field(mark.label.field), as: label},
    {type: "window", ops: ["lead"], fields: [coord], params: [1], as: [next]}
  ]}];
  const stroke = {value: "black"}, strokeWidth = {value: mark.strokeWidth ?? 1};
  const left = {signal: edge("left")}, right = {signal: edge("right")};
  const top = {signal: edge("top")}, bottom = {signal: edge("bottom")};
  const fill = typeof mark.fill === "string" ? {value: mark.fill} : {value: mark.fill ?? shadedBand};
  const marks: Mark[] = [
    {type: "rect", encode: {update: {x:left, x2:right, y:top, y2:bottom, fill}}},
    ...[top, bottom].map(y => ({type: "rule" as const, encode: {update: {x:left, x2:right, y, stroke, strokeWidth}}})),
    {type: "rule", from: {data: events}, encode: {update: {x: {field: coord}, y:top, y2:bottom, stroke, strokeWidth}}},
    {type: "text", from: {data: events}, encode: {update: {
      x: {field: coord}, y: {...bottom, offset: (mark.labelGap ?? 4) + (mark.labelDy ?? 0)}, text: {field: label},
      align: {value:"center"}, baseline: {value:"top"}, fontSize: {value:fontSize}, lineBreak: {value:"\n"},
      lineHeight: {value:mark.lineHeight ?? fontSize}
    }}}
  ];
  if (mark.intervals !== false) {
    data.push({name: gaps, source: events, transform: [{type:"filter", expr: "isValid(datum[" + q(next) + "])"}]});
    const labels = Array.isArray(mark.intervals) ? q(mark.intervals) + "[" + row + "-1]" :
      `'(' + (${row} <= 14 ? substring('가나다라마바사아자차카타파하', ${row}-1, ${row}) : ${row}) + ')'`;
    marks.push({type:"text", from:{data:gaps}, encode:{update:{
      x:{signal:`(datum[${q(coord)}] + datum[${q(next)}]) / 2`},
      y:{signal:`(${edge("top")} + ${edge("bottom")}) / 2`, offset:mark.intervalDy ?? 0},
      text:{signal:labels}, align:{value:"center"}, baseline:{value:"middle"},
      fontSize:{value:mark.intervalFontSize ?? fontSize}
    }}});
  }
  return {data, mark: {type:"group", ...(mark.name && {name:mark.name}), marks} as Mark};
}
