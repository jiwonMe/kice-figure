import {strata} from "./strata.js";
import {trajectory} from "./trajectory.js";
import {numberLine} from "./number-line.js";
import {columnChart} from "./column.js";
import {inclineTrack} from "./incline.js";
import {drawingGuide} from "./guide.js";
import {indexTextOwners, collectTextSources, type TextSources} from "./text-source.js";
import {windField} from "./wind.js";
import {glassware} from "./glass.js";
import {naturalSymbols} from "./natural.js";
import {periodChart} from "./period.js";
import {particleScene} from "./particle.js";
import {orbitalBoxes} from "./spin.js";
import {pointCloud} from "./cloud.js";
import {radialDiagram} from "./radial.js";
import {tetrahedralNet} from "./tetra.js";
import {latticeNetwork} from "./lattice.js";
import {crystalCell} from "./crystal.js";
import {flowDiagram} from "./flow.js";
import {DiagramPainter} from "./diagram.js";
import {intervalStrip} from "./strip.js";
import {chromosomeSet} from "./chromosome.js";
import {nerveDiagram} from "./nerve.js";
import {pendulum} from "./pendulum.js";
import {railCircuit} from "./rail.js";
import {signalPlot} from "./signal.js";
import {symbolLegend} from "./key.js";
import {inductionLoop} from "./induction.js";
import {fieldLines} from "./flux.js";
import {manometer} from "./manometer.js";
import {contourDrawing} from "./contour.js";
import {apparatusScene} from "./apparatus.js";
import {statePath} from "./state.js";
import {oceanWave} from "./ocean.js";
import {wavefronts} from "./wavefronts.js";
import {fringePattern} from "./fringe.js";
import {opticalBench} from "./bench.js";
import {rayDiagram} from "./ray.js";
import {motionTrack} from "./motion.js";
import {spectrum} from "./spectrum.js";
import {energyLevels} from "./energy.js";
import {fieldDiagram} from "./field.js";
import {orbitSystem} from "./orbit.js";
import {vesselSystem} from "./vessel.js";
import {pedigree} from "./pedigree.js";
import {circuit} from "./circuit.js";
import {plateauSeries} from "./plateau-series.js";
import {koreaMap} from "./korea-map.js";
import {worldMap} from "./world-map.js";
import {barSeries} from "./bar-series.js";
import {cladogram} from "./cladogram.js";
import {locusTrack} from "./locus-track.js";
import {sarcomere} from "./sarcomere.js";
import {electronShell} from "./electron-shell.js";
import {molecule} from "./molecule.js";
import {table} from "./table.js";
import {sectorPattern} from "./sector-pattern.js";
import {nodeLink} from "./node-link.js";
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
import {ordinalCube} from "./ordinal-cube.js";
import {timeline} from "./timeline.js";
import {crossings} from "./crossings.js";
import {pointLinks} from "./point-links.js";
import {wave} from "./wave.js";
import {setDiagram} from "./set-diagram.js";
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
      if (mark.type === "plotAxis" && typeof mark.origin === "object" && mark.origin.name) names.add(mark.origin.name);
      if (mark.type === "plotAxis" && mark.title?.name) names.add(mark.title.name);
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

/** For each scope, map lowered Vega mark indices back to authoring indices. */
export type MarkSources = Map<string, number[]>;

interface CompileContext {
  sources?: MarkSources;
  allocate: (purpose: string) => string;
  allocateMeasurement: (purpose: string) => string;
  roles: Set<string>;
  background: Spec["background"];
  config?: Config;
}

function compileScope(scope: FigureScope & Pick<FigureSpec, "encode">, inheritedScales: Map<string, ScaleType>,
  path: string, context: CompileContext) {
  const {allocate, allocateMeasurement, background, roles} = context;
  const plot = plotBounds(scope.plot);
  for (const data of scope.data ?? []) {
    if (data.transform?.some(t => t.type === "wave" || t.type === "crossings" || "polar" in t)) {
      data.transform = data.transform.flatMap((t, i) => {
        if (t.type === "crossings") return crossings(t,allocate);
        if (t.type !== "wave") return lowerPolarPie(t);
        if (i || "source" in data || "url" in data || "values" in data)
          throw new TypeError("wave must start a generated dataset");
        return wave(t, allocate("waveIndex"));
      });
    }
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
    delete mark.locked;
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
  const sources: number[] | undefined = context.sources ? [] : undefined;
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
    } else if (mark.type === "koreaMap") {
      emit(koreaMap(mark), mark);
    } else if (mark.type === "worldMap") {
      emit(worldMap(mark), mark);
    } else if (mark.type === "orbitSystem") {
      emit(orbitSystem(mark), mark);
    } else if (mark.type === "fieldDiagram") {
      emit(fieldDiagram(mark), mark);
    } else if (mark.type === "energyLevels") {
      emit(energyLevels(mark), mark);
    } else if (mark.type === "spectrum") {
      emit(spectrum(mark), mark);
    } else if (mark.type === "motionTrack") {
      emit(motionTrack(mark), mark);
    } else if (mark.type === "rayDiagram") {
      emit(rayDiagram(mark), mark);
    } else if (mark.type === "opticalBench") {
      emit(opticalBench(mark), mark);
    } else if (mark.type === "fringePattern") {
      emit(fringePattern(mark), mark);
    } else if (mark.type === "wavefronts") {
      emit(wavefronts(mark), mark);
    } else if (mark.type === "oceanWave") {
      emit(oceanWave(mark), mark);
    } else if (mark.type === "statePath") {
      emit(statePath(mark), mark);
    } else if (mark.type === "apparatusScene") {
      emit(apparatusScene(mark), mark);
    } else if (mark.type === "contourDrawing") {
      emit(contourDrawing(mark), mark);
    } else if (mark.type === "manometer") {
      emit(manometer(mark), mark);
    } else if (mark.type === "fieldLines") {
      emit(fieldLines(mark), mark);
    } else if (mark.type === "inductionLoop") {
      emit(inductionLoop(mark), mark);
    } else if (mark.type === "symbolLegend") {
      emit(symbolLegend(mark), mark);
    } else if (mark.type === "signalPlot") {
      emit(signalPlot(mark), mark);
    } else if (mark.type === "railCircuit") {
      emit(railCircuit(mark), mark);
    } else if (mark.type === "pendulum") {
      emit(pendulum(mark), mark);
    } else if (mark.type === "nerveDiagram") {
      emit(nerveDiagram(mark), mark);
    } else if (mark.type === "chromosomeSet") {
      emit(chromosomeSet(mark), mark);
    } else if (mark.type === "intervalStrip") {
      emit(intervalStrip(mark), mark);
    } else if (mark.type === "flowDiagram") {
      emit(flowDiagram(mark), mark);
    } else if (mark.type === "crystalCell") {
      emit(crystalCell(mark), mark);
    } else if (mark.type === "latticeNetwork") {
      emit(latticeNetwork(mark), mark);
    } else if (mark.type === "tetrahedralNet") {
      emit(tetrahedralNet(mark), mark);
    } else if (mark.type === "radialDiagram") {
      emit(radialDiagram(mark), mark);
    } else if (mark.type === "pointCloud") {
      emit(pointCloud(mark), mark);
    } else if (mark.type === "orbitalBoxes") {
      emit(orbitalBoxes(mark), mark);
    } else if (mark.type === "particleScene") {
      emit(particleScene(mark), mark);
    } else if (mark.type === "periodChart") {
      emit(periodChart(mark), mark);
    } else if (mark.type === "naturalSymbols") {
      emit(naturalSymbols(mark), mark);
    } else if (mark.type === "glassware") {
      emit(glassware(mark), mark);
    } else if (mark.type === "windField") {
      emit(windField(mark), mark);
    } else if (mark.type === "drawingGuide") {
      emit(drawingGuide(mark), mark);
    } else if (mark.type === "columnChart") {
      emit(columnChart(mark), mark);
    } else if (mark.type === "numberLine") {
      emit(numberLine(mark), mark);
    } else if (mark.type === "trajectory") {
      emit(trajectory(mark), mark);
    } else if (mark.type === "strata") {
      emit(strata(mark), mark);
    } else if (mark.type === "inclineTrack") {
      emit(inclineTrack(mark), mark);
    } else if (mark.type === "vesselSystem") {
      emit(vesselSystem(mark), mark);
    } else if (mark.type === "pedigree") {
      emit(pedigree(mark), mark);
    } else if (mark.type === "circuit") {
      emit(circuit(mark), mark);
    } else if (mark.type === "nodeLink") {
      emit(nodeLink(mark, allocate));
    } else if (mark.type === "barSeries") {
      if ([mark.category].flat().some(slot => scales.get(slot.scale) !== "band") || !scales.has(mark.valueScale))
        throw new TypeError(where + " needs a categorical band scale and a value scale");
      if (scales.get(mark.valueScale) === "log") throw new TypeError(where + ".valueScale must support the zero baseline");
      const group = barSeries(mark, allocate, allocateMeasurement);
      compileScope(group, scales, where + ".marks", context);
      emit(group as GroupMark);
    } else if (mark.type === "sectorPattern") {
      const group = sectorPattern(mark, allocate);
      compileScope(group, scales, where + ".marks", context);
      emit(group as GroupMark);
    } else if (mark.type === "table") {
      emit(table(mark, allocate, allocateMeasurement));
    } else if (mark.type === "plateauSeries") {
      if (!scales.has(mark.x.scale) || !scales.has(mark.y.scale)) throw new TypeError(where + " requires x and y scales in scope");
      emit(plateauSeries(mark, allocate));
    } else if (mark.type === "molecule") {
      emit(molecule(mark));
    } else if (mark.type === "electronShell") {
      emit(electronShell(mark));
    } else if (mark.type === "sarcomere" || mark.type === "locusTrack" || mark.type === "cladogram") {
      const layer = mark.type === "sarcomere" ? sarcomere(mark, allocateMeasurement) :
        mark.type === "locusTrack" ? locusTrack(mark) : cladogram(mark);
      // These three original mark types store absolute coordinates inside their group.
      if (mark.annotations?.length) {
        const notes = new DiagramPainter(1);
        notes.annotate(mark.annotations);
        layer.marks!.push(notes.group(mark));
      }
      emit(layer, mark);
    } else if (mark.type === "timeline") {
      if (mark.x && !scales.has(mark.x.scale)) throw new TypeError(where + ".x.scale must name a scale in scope");
      const strip = timeline(mark, plot, allocate);
      (scope.data ??= []).push(...strip.data);
      emit(strip.mark);
    } else if (mark.type === "setDiagram") {
      emit(setDiagram(mark, allocate));
    } else if (mark.type === "ordinalCube") {
      for (const layer of ordinalCube(mark, allocateMeasurement)) emit(layer);
    } else if (mark.type === "pointLinks") {
      if (previous.get(mark.target)?.type !== "symbol") throw new TypeError(where + ".target must name a preceding symbol mark");
      emit(pointLinks(mark, allocate("links"), plot));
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
      const guide = plotGuide(mark, plot, allocate("ticks"), type, allocate);
      (scope.data ??= []).push(...guide.data);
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
    if (sources) while (sources.length < marks.length) sources.push(index);
  }
  if (sources) context.sources?.set(path, sources);
  scope.marks = orderAnnotationBackgrounds(marks, paintBefore, scope, context.config, scales);
  return scope;
}

export function compileFigure(figure: FigureSpec): Spec {
  return compileFigureInput(figure);
}

// JSON file readers have an unknown input. Share one validation pass with the
// typed authoring API before either path enters the compiler.
export function compileFigureInput(input: unknown, sources?: MarkSources, labels?: TextSources): Spec {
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
  const allocate = nameAllocator(spec);
  const measurementMarks: string[] = [];
  const allocateMeasurement = (purpose: string) => {
    const name = allocate(purpose);
    measurementMarks.push(name);
    return name;
  };
  const context = {sources, allocate, allocateMeasurement, roles: new Set<string>(), config: spec.config, background: spec.background};
  if (labels && spec.marks) indexTextOwners(spec.marks);
  compileScope(spec, new Map(), "marks", context);
  if (labels) {
    labels.clear();
    collectTextSources((spec as Spec).marks ?? [], labels);
  }
  installGuideStyles(spec, context.roles);
  if (measurementMarks.length) spec.usermeta = {...spec.usermeta, kiceFigureMeasurementMarks: measurementMarks};
  // compileScope has resolved all Figure-only geometry in this cloned spec.
  return configureTypography(spec as Spec, typography ?? (page ? "kice-print" : undefined));
}
