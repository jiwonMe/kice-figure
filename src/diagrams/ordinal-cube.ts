import {splitAccessPath, type GroupMark, type Mark} from "vega";
import type {OrdinalCubeMark} from "../types.js";
import {paragraphLine} from "../print/paragraph.js";
import {arrowhead} from "../print/print-marks.js";

type Point = [number, number];
type Vertex = [number, number, number];
type Allocate = (purpose: string) => string;
const value = <const T>(v: T) => ({value: v});
const signal = (expr: string) => ({signal: expr});

export function ordinalCube(mark: OrdinalCubeMark, allocateMeasurement: Allocate): Mark[] {
  const {x, y, size, from} = mark;
  const depthX = mark.depthX ?? size * 0.5, depthY = mark.depthY ?? size * 0.38;
  const fontSize = mark.fontSize ?? size * 0.21;
  const project = ([a, b, c]: Vertex): Point => [x + a * size - b * depthX, y - c * size - b * depthY];
  const marks: Mark[] = [];
  function rule([x1, y1]: Point, [x2, y2]: Point, weight: number, hidden = false) {
    marks.push({type: "rule", encode: {update: {
      x: value(x1), y: value(y1), x2: value(x2), y2: value(y2),
      stroke: value("black"), strokeWidth: value(weight),
      ...(hidden && {strokeDash: value<number[]>([size * 0.045, size * 0.03])})
    }}});
  }
  function label(text: string, px: number, py: number, letter = false) {
    marks.push({type: "text", encode: {update: {
      text: value(text), x: value(px), y: value(py), align: value("center"),
      baseline: value("middle"), fontSize: value(fontSize * (letter ? 1.12 : 1))
    }}});
  }
  // Each dimension supplies four parallel edges. The three touching the
  // origin are the axes. Three edges touching the far lower corner are hidden.
  for (const axis of [0, 1, 2]) {
    for (const pair of [[0, 1], [1, 0], [1, 1]]) {
      const start: Vertex = [0, 0, 0];
      start[(axis + 1) % 3] = pair[0];
      start[(axis + 2) % 3] = pair[1];
      const end: Vertex = [...start];
      end[axis] = 1;
      const hidden = [start, end].some(([a, b, c]) => a === 1 && b === 1 && c === 0);
      rule(project(start), project(end), size * 0.0095, hidden);
    }
  }
  const tips: Vertex[] = [[1.6, 0, 0], [0, 1.87, 0], [0, 0, 1.93]];
  const bounds = {left: 0, right: 0, top: 0, bottom: 0};
  for (const tip of tips) {
    const [tx, ty] = project(tip);
    const length = Math.hypot(tx - x, ty - y);
    const shorten = size * 0.085 / length;
    rule([x, y], [tx - (tx - x) * shorten, ty - (ty - y) * shorten], size * 0.018);
    marks.push(arrowhead({type: "arrowhead", x: tx, y: ty,
      direction: Math.atan2(tx - x, y - ty) * 180 / Math.PI,
      shape: "curved", length: size * 0.17, width: size * 0.11}, bounds));
  }
  const [right, back, top] = tips.map(project);
  label("X", right[0] + fontSize * 0.46, right[1] - 1, true);
  label("Y", back[0] - fontSize * 0.51, back[1] - fontSize * 0.3, true);
  label("Z", top[0], top[1] - fontSize * 0.61, true);
  label("낮음", x + fontSize * (mark.originLabel === "after" ? 1.14 : 0.05), y + fontSize * 0.81);
  label("높음", right[0] - fontSize * 1.45, y + fontSize * 0.78);
  label("높음", back[0], back[1] + fontSize * 1.2);
  label("높음", x + fontSize * 1.26, top[1] + fontSize);

  const field = (key: string) => "datum" + splitAccessPath(key).map(k => "[" + JSON.stringify(k) + "]").join("");
  const a = field(mark.xField), b = field(mark.yField), c = field(mark.zField);
  const position = {x: signal(`${x} + ${a} * ${size} - ${b} * ${depthX}`),
    y: signal(`${y} - ${c} * ${size} - ${b} * ${depthY}`)};
  marks.push({type: "symbol", ...(mark.name && {name: mark.name}), from,
    encode: {update: {...position, size: value((size * 0.078) ** 2), fill: value("black")}}});
  const dx = mark.dxField ? field(mark.dxField) : "";
  const dy = mark.dyField ? field(mark.dyField) : "";
  // Keep the front labels clear of the horizontal axis. At the back of the
  // cube the four points leave space on the diagonals outside their face.
  const front = `${b} < 0.5`, rightSide = `${a} >= 0.5`, upper = `${c} >= 0.5`;
  const fallbackX = `(${rightSide} ? 1 : -1) * (${front} || (${rightSide} && !(${upper})) ? 0.82 : 0.58) * ${fontSize}`;
  const frontDy = `(${rightSide} ? (${upper} ? -0.12 : -0.77) : (${upper} ? 0.53 : 0.74))`;
  const backDy = `(${upper} ? -0.72 : (${rightSide} ? -0.36 : 0.8))`;
  const fallbackY = `(${front} ? ${frontDy} : ${backDy}) * ${fontSize}`;
  marks.push({type: "text", from, encode: {update: {
    ...position, text: {field: mark.labelField}, align: value("center"), baseline: value("middle"),
    fontSize: value(fontSize * 1.12),
    dx: signal(dx ? `isValid(${dx}) ? ${dx} : ${fallbackX}` : fallbackX),
    dy: signal(dy ? `isValid(${dy}) ? ${dy} : ${fallbackY}` : fallbackY)
  }}});
  if (mark.legend) marks.push(cubeLegend(mark.legend, fontSize, allocateMeasurement));
  return marks;
}

type CubeLegend = NonNullable<OrdinalCubeMark["legend"]>;

function cubeLegend(legend: CubeLegend, defaultSize: number, allocateMeasurement: Allocate): GroupMark {
  const size = legend.fontSize ?? defaultSize, leading = legend.lineHeight ?? size * 1.25;
  const padding = legend.padding ?? size / 2, paddingY = legend.paddingY ?? padding;
  const indent = legend.indent ?? size * 2.6;
  const lineWidth = legend.width-indent-padding;
  if (lineWidth <= 0) throw new RangeError("ordinalCube legend width must leave space for the criteria");
  const axes = ["x","y","z"] as const;
  const paragraphs = axes.map(axis => legend.criteria[axis].split("\n"));
  const lines = paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0);
  const bodyHeight = size + (lines-1)*leading;
  const height = legend.height ?? bodyHeight + 2*paddingY + 2*(legend.rowGap ?? size*.35);
  const extra = (height - 2*paddingY - bodyHeight)/2;
  const marks: Mark[] = [{type:"rect", encode:{update:{x:value(0), y:value(0),
    width:value(legend.width), height:value(height), fill:value("white"), stroke:value("#171717"), strokeWidth:value(.95)}}}];
  let y = paddingY + size*.84;
  for (const [i, axis] of axes.entries()) {
    marks.push({type:"symbol", encode:{update:{
      x:value(padding+size*.12), y:value(y-size*.34), size:value((size*.22)**2), fill:value("black")
    }}}, {type:"text", encode:{update:{
      x:value(padding+size*.6), y:value(y), text:value(axis.toUpperCase()+":"), fontSize:value(size*1.09)
    }}});
    const paragraph = paragraphs[i];
    for (const [lineIndex, text] of paragraph.entries()) {
      marks.push(paragraphLine(text, indent, y, lineWidth, size, Boolean(legend.justify && lineIndex < paragraph.length - 1), allocateMeasurement));
      y += leading;
    }
    y += extra;
  }
  return {type:"group", encode:{update:{x:value(legend.x), y:value(legend.y)}}, marks};
}
