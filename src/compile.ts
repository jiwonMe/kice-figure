import type {Config, GroupMark, Mark, RectMark, ScaleType, Spec} from "vega";
import type {FigureMark, FigureScope, FigureSpec, IntervalEndpoint, IntervalMark} from "./types.js";
import {configureTypography} from "./typography.js";
import {assertFigureSchema} from "./validate.js";
import {compileIntervalAnnotation, orderAnnotationBackgrounds} from "./interval-annotations.js";
import {compilePrintMark, isPrintMark} from "./print-marks.js";
import {bandPosition} from "./positions.js";
import {intervalGuide} from "./interval-guide.js";
import {compileFraction} from "./fraction.js";
import {compileFootnotes} from "./inline-note.js";
import {lowerPolarPie} from "./polar-pie.js";
import {plotSeries, seriesLayers} from "./plot-series.js";
import {plotAxis} from "./plot-axis.js";
import {installGuideStyles, plotBounds, plotFrame, plotGuide, resolvePlotPositions, resolvePlotRange, swatchLegend, verticalText} from "./plot.js";

const vegaSchema = "https://vega.github.io/schema/vega/v6.json";
const positionChannels = new Set(["x", "x2", "xc", "width", "y", "y2", "yc", "height"]);

function requireName(value: unknown, path: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(path + " must be a nonempty string");
  }
}

function endpoint(ref: IntervalEndpoint | undefined, scale: string, path: string) {
  if (ref && Object.keys(ref).length === 1) {
    if (typeof ref.field === "string" && ref.field.trim()) return {scale, field: ref.field};
    if (typeof ref.value === "number" && Number.isFinite(ref.value)) return {scale, value: ref.value};
  }
  throw new TypeError(path + " requires a field name or a finite numeric value");
}

function compileInterval(mark: IntervalMark, scales: Map<string, ScaleType>, path: string): RectMark {
  const {orient, band, extent, encode = {}, ...rest} = mark;
  if (orient !== "horizontal" && orient !== "vertical") {
    throw new TypeError(path + ".orient must be horizontal or vertical");
  }
  if (!Array.isArray(band) || !band.length) {
    throw new TypeError(path + ".band must contain at least one band scale and field");
  }
  band.forEach((slot, index) => {
    const key = path + ".band[" + index + "]";
    requireName(slot?.field, key + ".field");
    if (scales.get(slot.scale) !== "band") {
      throw new TypeError(key + ".scale must name a band scale in scope");
    }
  });
  const position = bandPosition(band);
  if (!extent || !scales.has(extent.scale)) {
    throw new TypeError(path + ".extent.scale must name a scale in scope");
  }
  const start = endpoint(extent.from, extent.scale, path + ".extent.from");
  const end = endpoint(extent.to, extent.scale, path + ".extent.to");
  const breadth = {scale: band.at(-1)!.scale, band: 1};
  const geometry = orient === "vertical"
    ? {x: position, width: breadth, y: end, y2: start}
    : {y: position, height: breadth, x: start, x2: end};
  for (const [set, channels] of Object.entries(encode)) {
    for (const channel of Object.keys(channels)) {
      if (positionChannels.has(channel)) {
        throw new TypeError(path + ".encode." + set + "." + channel + " conflicts with band or extent");
      }
    }
  }
  return {...rest, type: "rect", encode: {...encode, update: {...encode.update, ...geometry}}};
}

// Internal data and scale names must never shadow an author's names, including
// in nested group scopes and across forward references.
function nameAllocator(root: FigureScope) {
  const names = new Set<string>();
  function collect(scope: FigureScope) {
    for (const list of [scope.data, scope.scales, scope.signals, scope.marks]) {
      for (const item of list ?? []) if (item.name) names.add(item.name);
    }
    for (const mark of scope.marks ?? []) {
      if (mark.type === "group") {
        if (mark.from && "facet" in mark.from) names.add(mark.from.facet.name);
        collect(mark);
      }
      if (mark.type === "plotGuide" && mark.parts) {
        for (const part of Object.values(mark.parts)) if (typeof part === "object" && part.name) names.add(part.name);
      }
      if (mark.type === "plotSeries") {
        for (const part of seriesLayers(mark)) if (part.name) names.add(part.name);
      }
      if (mark.type === "swatchLegend" && mark.label?.name) names.add(mark.label.name);
      if (mark.type === "plotAxis" && typeof mark.arrow === "object" && mark.arrow.name) names.add(mark.arrow.name);
    }
  }
  collect(root);
  let index = 0;
  return (purpose: string) => {
    let name;
    do { name = "__kice_" + purpose + "_" + index++; } while (names.has(name));
    names.add(name);
    return name;
  };
}

interface CompileContext {
  allocate: (purpose: string) => string;
  roles: Set<string>;
  background: Spec["background"];
  config?: Config;
}

function compileScope(scope: FigureScope & Pick<FigureSpec, "encode">, inheritedScales: Map<string, ScaleType>,
  path: string, context: CompileContext) {
  const {allocate, background, roles} = context;
  const plot = plotBounds(scope.plot);
  for (const data of scope.data ?? []) {
    if (data.transform?.some(transform => "polar" in transform)) data.transform = data.transform.flatMap(lowerPolarPie);
  }
  delete scope.plot;
  resolvePlotPositions(scope.encode, plot);
  for (const guide of [...(scope.axes ?? []), ...(scope.legends ?? []), scope.title]) {
    if (!guide || typeof guide === "string" || !guide.encode) continue;
    // Titles accept both a direct mark encoding and grouped title/subtitle encodings.
    resolvePlotPositions(guide.encode, plot);
    for (const part of Object.values(guide.encode)) resolvePlotPositions(part, plot);
  }
  const scales = new Map(inheritedScales);
  for (const scale of scope.scales ?? []) scales.set(scale.name, scale.type ?? "linear");
  for (const scale of scope.scales ?? []) {
    if (!("range" in scale)) continue;
    if (scale.range && typeof scale.range === "object" && "band" in scale.range) {
      const band = scale.range.band;
      if (scales.get(band) !== "band" || band === scale.name) {
        throw new TypeError("Scale " + scale.name + ".range.band must name a different band scale in scope");
      }
      scale.range = [0, {signal: "bandwidth(" + JSON.stringify(band) + ")"}];
    }
    if (scale.range !== undefined) scale.range = resolvePlotRange(scale.range, plot);
  }
  if (!scope.marks) return scope;

  for (const mark of scope.marks) {
    if ("encode" in mark) resolvePlotPositions(mark.encode, plot);
    if (mark.type !== "interval") continue;
    mark.orient ??= "vertical";
    if (!mark.extent.from && scales.get(mark.extent.scale) === "log") {
      throw new TypeError("An interval on a log scale requires an explicit extent.from");
    }
    mark.extent.from ??= {value: 0};
  }
  const paintBefore = new Map<Mark, string>();
  const targets = new Map<string, FigureMark>();
  for (const mark of scope.marks) if (mark.name) targets.set(mark.name, mark);
  const previous = new Map<string, FigureMark>();
  const marks: Mark[] = [];
  function emit(mark: Mark, source: FigureMark = mark) {
    for (const style of [mark.style].flat()) {
      if (typeof style === "string" && style.startsWith("kice:")) roles.add(style);
    }
    if (mark.name) previous.set(mark.name, source);
    marks.push(mark);
  }
  for (const [index, mark] of scope.marks.entries()) {
    const where = path + "[" + index + "]";
    if (mark.type === "group") {
      compileScope(mark, scales, where + ".marks", context);
      // This group now contains only lowered marks and native scale ranges.
      emit(mark as GroupMark);
    } else if (mark.type === "interval") {
      emit(compileInterval(mark, scales, where), mark);
    } else if (mark.type === "intervalGuide") {
      for (const rule of intervalGuide(mark, targets.get(mark.target), plot, where)) emit(rule);
    } else if ((mark.type === "text" || mark.type === "rect") && mark.anchor !== undefined) {
      emit(compileIntervalAnnotation(mark, targets, where, previous, paintBefore));
    } else if (isPrintMark(mark)) {
      emit(compilePrintMark(mark, {targets: previous, background, plot}, where));
    } else if (mark.type === "footnotes") {
      emit(compileFootnotes(mark, allocate, plot));
    } else if (mark.type === "fraction") {
      emit(compileFraction(mark, allocate, plot));
    } else if (mark.type === "plotSeries") {
      const series = plotSeries(mark, plot, allocate);
      if (series.data.length) (scope.data ??= []).push(...series.data);
      for (const layer of series.marks) emit(layer);
    } else if (mark.type === "plotFrame") {
      emit(plotFrame(mark, plot));
    } else if (mark.type === "plotAxis") {
      for (const component of plotAxis(mark, plot, context.config)) emit(component);
    } else if (mark.type === "plotGuide") {
      if (!scales.has(mark.scale)) throw new TypeError(where + ".scale must name a scale in scope");
      const type = scales.get(mark.scale)!;
      if (mark.step !== undefined && !["linear", "log", "pow", "sqrt", "symlog", "identity"].includes(type)) {
        throw new TypeError(where + ".step requires a numeric scale");
      }
      const guide = plotGuide(mark, plot, allocate("ticks"), type);
      (scope.data ??= []).push(guide.data);
      for (const component of guide.marks) emit(component);
    } else if (mark.type === "verticalText") {
      const title = verticalText(mark, allocate("glyphs"), plot);
      (scope.data ??= []).push(title.data);
      for (const component of title.marks) emit(component);
    } else if (mark.type === "swatchLegend") {
      if (!scales.has(mark.fillScale)) throw new TypeError(where + ".fillScale must name a scale in scope");
      const legend = swatchLegend(mark, allocate, plot);
      if (legend.entries) (scope.data ??= []).push(legend.entries);
      (scope.scales ??= []).push(legend.scale);
      for (const item of legend.marks) emit(item);
    } else {
      emit(mark);
    }
  }
  scope.marks = orderAnnotationBackgrounds(marks, paintBefore, scope, context.config, scales);
  return scope;
}

export function compileFigure(figure: FigureSpec): Spec {
  return compileFigureInput(figure);
}

// JSON file readers have an unknown input. Share one validation pass with the
// typed authoring API before either path enters the compiler.
export function compileFigureInput(input: unknown): Spec {
  const figure = assertFigureSchema(input);
  const {figureVersion, typography, page, ...spec} = structuredClone(figure);
  spec.$schema = vegaSchema;
  if (page) {
    spec.width = page.width;
    spec.height = page.height;
    spec.padding ??= 0;
    spec.autosize ??= "none";
    spec.background ??= "#fefefe";
  }
  const context = {allocate: nameAllocator(spec), roles: new Set<string>(), config: spec.config, background: spec.background};
  compileScope(spec, new Map(), "marks", context);
  installGuideStyles(spec, context.roles);
  // compileScope has resolved all Figure-only geometry in this cloned spec.
  return configureTypography(spec as Spec, typography ?? (page ? "kice-print" : undefined));
}
