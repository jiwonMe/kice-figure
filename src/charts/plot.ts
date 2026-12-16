import {verticalRows} from "../print/vertical-text.js";
import {bindTextItem} from "../print/text-source.js";
import {splitAccessPath} from "vega";
import type {Config, Data, Encode, EncodeEntry, From, Mark, NumericValueRef, PointScale, SignalRef, Spec} from "vega";
import type {FigureCoordinate, PlotBounds, PlotEdge, PlotFrameMark, PlotGuideMark, SinglePlotGuide, PlotPosition, SwatchLegendMark, VerticalTextMark} from "../types.js";
import {positioned} from "../workspace/positions.js";

// Plot edges are in the local Vega group's coordinates. Screen y increases down.
export function plotBounds(plot: PlotBounds = {}): Required<PlotBounds> {
  return {left: 0, top: 0, right: {signal: "width"}, bottom: {signal: "height"}, ...plot};
}

export function resolvePlotRange<T>(range: T, plot: Required<PlotBounds>) {
  if (range === "plotX") return [plot.left, plot.right];
  if (range === "plotY") return [plot.bottom, plot.top];
  return range;
}

function position(edge: number | NumericValueRef, offset = 0): NumericValueRef {
  if (typeof edge === "number") return {value: edge + offset};
  return positioned(edge, offset);
}

function isPlotPosition(ref: unknown): ref is PlotPosition {
  return typeof ref === "object" && ref !== null && "plot" in ref;
}

function plotCoordinate(ref: number | SignalRef | PlotPosition, plot: Required<PlotBounds>): number | NumericValueRef;
function plotCoordinate(ref: FigureCoordinate, plot: Required<PlotBounds>): number | NonNullable<EncodeEntry["x"]>;
function plotCoordinate(ref: FigureCoordinate, plot: Required<PlotBounds>) {
  return isPlotPosition(ref) ? position(plot[ref.plot], ref.offset) : ref;
}

export function plotValueRef(ref: FigureCoordinate, plot: Required<PlotBounds>): NonNullable<EncodeEntry["x"]> {
  const coordinate = plotCoordinate(ref, plot);
  return typeof coordinate === "number" ? {value: coordinate} : coordinate;
}

export function resolvePlotPositions(encode: unknown, plot: Required<PlotBounds>) {
  if (!encode || typeof encode !== "object") return;
  for (const set of Object.values(encode) as unknown[]) {
    if (!set || typeof set !== "object") continue;
    for (const channel of ["x", "xc", "x2", "y", "yc", "y2"]) {
      const channels = set as Record<string, unknown>;
      const ref = channels[channel];
      if (isPlotPosition(ref)) channels[channel] = plotCoordinate(ref, plot);
    }
  }
}

function nativeMark(type: "rect" | "rule" | "text", name: string | undefined, style: string | string[] | null,
  from: From | null, defaults: EncodeEntry, encode?: Encode<EncodeEntry>): Mark {
  return {
    type, ...(name && {name}), ...(style && {style}), ...(from && {from}),
    encode: {...encode, update: {...defaults, ...encode?.update}}
  };
}

const guideStyles: NonNullable<Config["style"]> = {
  "kice:vertical-parenthesis": {font: "Times New Roman, serif"},
  "kice:brackets": {stroke: "black", fill: null},
  "kice:dividers": {stroke: "black", strokeWidth: 1},
  "kice:projection": {stroke: "#777", strokeWidth: 1, strokeDash: [4, 3]},
  "kice:line": {stroke: "black", strokeWidth: 1.5},
  "kice:point": {fill: "black", size: 36},
  "kice:frame": {fill: "transparent", stroke: "black", strokeWidth: 1},
  "kice:grid": {stroke: "#888"},
  "kice:ticks": {stroke: "black"},
  "kice:swatch": {stroke: "black", strokeWidth: 1},
  "kice:legend-label": {fontSize: 16}
};

// Vega applies named styles in order, then the mark's own encodings.
function roleStyle(role: string, userStyle?: string | string[]) {
  return userStyle ? [role, ...[userStyle].flat()] : role;
}

export function installGuideStyles(spec: Pick<Spec, "config">, roles: Set<string>) {
  if (!roles.size) return;
  const styles = (spec.config ??= {}).style ??= {};
  for (const name of roles) {
    if (guideStyles[name]) styles[name] = {...guideStyles[name], ...styles[name]};
  }
}

export function plotFrame(mark: PlotFrameMark, plot: Required<PlotBounds>) {
  return nativeMark("rect", mark.name, roleStyle("kice:frame", mark.style), null, {
    x: position(plot.left), x2: position(plot.right), y: position(plot.top), y2: position(plot.bottom)
  }, mark.encode);
}

// A scale's discrete domain is already unique, ordered and reactive.
function domainEntries(name: string, scale: string, field: string): Data {
  return {name, values: [{}], transform: [
    {type: "formula", expr: "domain(" + JSON.stringify(scale) + ")", as: "domain"},
    {type: "flatten", fields: ["domain"], as: [field]}
  ]};
}

function tickData({scale, step, values, interior, excludeEndpoint}: PlotGuideMark, name: string): Data {
  if (values === "domain") return domainEntries(name, scale, "value");
  if (Array.isArray(values)) return {name, values: values.map(value => ({value}))};
  if (values) {
    // Formula marks the alias as modified, so the aggregate regroups edited observations.
    const field = "datum" + splitAccessPath(values.field).map(key => "[" + JSON.stringify(key) + "]").join("");
    return {name, source: values.data, transform: [
      {type: "formula", expr: field, as: "value"},
      {type: "filter", expr: "isValid(datum.value)"},
      {type: "aggregate", groupby: ["value"]}
    ]};
  }
  // Generate integer multiples in data space; changing the scale domain rebuilds the ticks.
  const extent = "extent(domain(" + JSON.stringify(scale) + "))";
  const low = extent + "[0] / " + step;
  const high = extent + "[1] / " + step;
  // Round negligible floating error at decimal multiples such as 0.3 / 0.1.
  const start = interior || excludeEndpoint === "min" ? "floor(" + low + " + 1e-10) + 1" : "ceil(" + low + " - 1e-10)";
  const stop = interior || excludeEndpoint === "max" ? "ceil(" + high + " - 1e-10)" : "floor(" + high + " + 1e-10) + 1";
  return {name, transform: [
    {type: "sequence", start: {signal: start}, stop: {signal: stop}, as: "index"},
    {type: "formula", expr: "datum.index * " + step, as: "value"}
  ]};
}

function guideMark(mark: SinglePlotGuide, plot: Required<PlotBounds>, ticks: string, scaleType: string) {
  const {orient, part, scale, size = 5, gap = 4} = mark;
  const side = orient === "left" || orient === "right";
  const across = side ? "x" : "y";
  const along = side ? "y" : "x";
  const inward = orient === "left" || orient === "top" ? 1 : -1;
  const opposite: PlotEdge = ({left: "right", right: "left", top: "bottom", bottom: "top"} as const)[orient];
  const geometry: EncodeEntry = {[along]: {scale, field: "value", ...(scaleType === "band" && {band: 0.5})}};
  if (part === "labels") {
    geometry[across] = position(plot[orient], -inward * gap);
    geometry.text = mark.step === undefined ? {field: "value"} : {signal: "format(datum.value, '.15~g')"};
    geometry.align = {value: side ? (orient === "left" ? "right" : "left") : "center"};
    geometry.baseline = {value: side ? "middle" : orient === "bottom" ? "top" : "bottom"};
  } else {
    geometry[across] = position(plot[orient]);
    geometry[across + "2"] = part === "grid" ? position(plot[opposite]) : position(plot[orient], inward * size);
  }
  return nativeMark(part === "labels" ? "text" : "rule", mark.name,
    roleStyle("kice:" + part, mark.style), {data: ticks}, geometry, mark.encode);
}

export function plotGuide(mark: PlotGuideMark, plot: Required<PlotBounds>, ticks: string, scaleType: string,
  allocate: (purpose: string) => string) {
  const data = [tickData(mark, ticks)];
  if (!mark.parts) return {data, marks: [guideMark(mark, plot, ticks, scaleType)]};
  const {parts, ...common} = mark;
  const marks: Mark[] = [];
  if (parts.dividers) {
    if (scaleType !== "band" && scaleType !== "point") throw new TypeError("plotGuide dividers require a band or point scale");
    const {name, style, encode, size} = parts.dividers === true ? {} : parts.dividers;
    const source = allocate("dividers");
    data.push({name: source, source: ticks, transform: [
      {type: "window", ops: ["lead"], fields: ["value"], params: [1], as: ["next"]},
      {type: "filter", expr: "isValid(datum.next)"}
    ]});
    const scale = JSON.stringify(mark.scale);
    const width = scaleType === "band" ? ` + bandwidth(${scale})` : "";
    const at = {signal: `(scale(${scale}, datum.value) + scale(${scale}, datum.next)${width}) / 2`};
    const horizontal = mark.orient === "top" || mark.orient === "bottom";
    const near = position(plot[horizontal ? "top" : "left"]), far = position(plot[horizontal ? "bottom" : "right"]);
    const edge = plot[mark.orient], inward = mark.orient === "top" || mark.orient === "left" ? 1 : -1;
    const start = size === undefined ? near : position(edge), end = size === undefined ? far : position(edge, size*inward);
    const geometry = horizontal ? {x:at,y:start,y2:end} : {y:at,x:start,x2:end};
    const channels = {update: encode};
    resolvePlotPositions(channels, plot);
    marks.push(nativeMark("rule", name, roleStyle("kice:dividers", style), {data: source}, geometry, channels));
  }
  for (const part of ["grid", "ticks", "labels"] as const) {
    const layer = parts[part];
    if (!layer) continue;
    const {encode, ...settings} = layer === true ? {} : layer;
    const style = encode ? {update: encode} : undefined;
    resolvePlotPositions(style, plot);
    marks.push(guideMark({...common, ...settings, part, encode: style}, plot, ticks, scaleType));
  }
  if (parts.brackets) {
    if (scaleType !== "band") throw new TypeError("plotGuide brackets require a band scale");
    const {gap = 2, size = 5, inset = 0, name, style, encode} = parts.brackets === true ? {} : parts.brackets;
    const side = mark.orient === "left" || mark.orient === "right";
    const outward = mark.orient === "bottom" || mark.orient === "right" ? 1 : -1;
    const scale = JSON.stringify(mark.scale);
    // The path is local to the outside tip of the bracket; each span follows the live band.
    const span = `max(0, bandwidth(${scale}) - 2 * (${inset}))`;
    const rise = outward * size;
    const path = side ? `'M0,0h${rise}v' + ${span} + 'h${-rise}'` : `'M0,0v${rise}h' + ${span} + 'v${-rise}'`;
    const at = position(plot[mark.orient], outward*gap);
    const start = {scale:mark.scale, field:"value", offset:inset};
    marks.push({type:"path", ...(name && {name}), style:roleStyle("kice:brackets",style), from:{data:ticks},
      encode:{update:{...encode, x:side ? at : start, y:side ? start : at, path:{signal:path}}}});
  }
  return {data, marks};
}

export function swatchLegend(mark: SwatchLegendMark, allocate: (purpose: string) => string, plot: Required<PlotBounds>) {
  const {field = "value", fillScale, x, y, direction = "vertical", symbol = {}, label = {}} = mark;
  const entries = mark.from ? null : domainEntries(allocate("entries"), fillScale, field);
  const from = mark.from ?? {data: entries!.name};
  const layoutScale = allocate("legend");
  const width = symbol.width ?? 16, height = symbol.height ?? 16;
  const horizontal = direction === "horizontal";
  const step = mark.step ?? (horizontal ? width + 72 : height + 8);
  const scale: PointScale = {
    name: layoutScale, type: "point", domain: {data: from.data, field},
    range: {step}, padding: 0, align: 0
  };
  const at = (axis: "x" | "y", offset = 0) => {
    const origin = axis === "x" ? x : y;
    const start = position(plotCoordinate(origin, plot), offset);
    return horizontal === (axis === "x")
      ? positioned(start, {scale: layoutScale, field}) : start;
  };
  return {scale, entries, marks: [
    nativeMark("rect", mark.name, "kice:swatch", from, {
      x: at("x"), y: at("y", -height / 2), width: {value: width}, height: {value: height},
      fill: {scale: fillScale, field}, ...(symbol.stroke && {stroke: {value: symbol.stroke}}),
      ...(symbol.strokeWidth !== undefined && {strokeWidth: {value: symbol.strokeWidth}})
    }),
    nativeMark("text", label.name, "kice:legend-label", from, {
      x: at("x", width + (label.gap ?? 6)), y: at("y", label.dy ?? 0),
      ...(label.dy === undefined && {baseline: {value: "middle"}}),
      text: label.text ?? {field}, align: {value: label.align ?? "left"},
      ...(label.fontSize && {fontSize: {value: label.fontSize}}), ...(label.font && {font: {value: label.font}})
    })
  ]};
}

export function verticalText(mark: VerticalTextMark, name: string, plot: Required<PlotBounds>) {
  const {size, rows, suffix} = verticalRows(mark);
  const letters = rows.length;
  const paint = mark.fill ? {fill: {value: mark.fill}} : {};
  if (suffix && !mark.suffix?.font) rows.push(suffix);
  const x = position(plotCoordinate(mark.x, plot));
  const y = position(plotCoordinate(mark.y, plot));
  const marks = [nativeMark("text", mark.name, null, {data: name}, {
    x, y: positioned(y, {field: "offset"}), text: {field: "text"},
    ...paint, align: {value: "center"}, fontSize: {field: "size"}, ...(mark.font && {font: {value: mark.font}})
  })];
  if (suffix && mark.suffix?.font) marks.push(nativeMark("text", undefined, null, null, {
    x, y: positioned(y, suffix.offset), text: {value: suffix.text}, ...paint, align: {value: "center"},
    fontSize: {value: suffix.size}, font: {value: mark.suffix.font}
  }));
  // Two identical letters may be independent editing targets if the second
  // one is a unit. Never infer the source from the displayed string.
  for (let i = 0; i < letters; i++) bindTextItem(marks[0], i, mark, "text");
  if (mark.suffix && suffix)
    bindTextItem(marks[mark.suffix.font ? 1 : 0], mark.suffix.font ? 0 : letters, mark.suffix, "text");
  const last = suffix ?? rows.at(-1);
  if (mark.parentheses && last) {
    // The row position is a baseline. Leave room for both the full
    // Hangul glyph and the half-width of the rotated parenthesis.
    const top = -1.03 * size;
    const bottom = last.offset + 0.27 * last.size + 0.17 * size;
    for (const [text, displacement] of [["(", top], [")", bottom]] as const) {
      marks.push(nativeMark("text", undefined, "kice:vertical-parenthesis", null, {
        x, y: positioned(y, displacement), text: {value: text}, angle: {value: 90},
        ...paint, align: {value: "center"}, dy: {value: 0.24 * size}, fontSize: {value: size}
      }));
    }
  }
  return {data: {name, values: rows}, marks};
}
