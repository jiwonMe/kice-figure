import {sectionSolid} from "./math/sections/render.js";
import {mathDiagram} from "./math/compile.js";
import {mathKey, preparedFormula, prepareMath, type MathScenes} from "./math/prepare.js";
import {sedimentSurface} from "./earth/sediment-surface.js";
import {sedimentBlock} from "./earth/sediment-block.js";
import {radarChart} from "./charts/radar.js";
import {newsClip} from "./diagrams/news/render.js";
import {examDialogue} from "./diagrams/exam-dialogue.js";
import {bubbleChart} from "./charts/bubble.js";
import {bitmapPlate} from "./illustration/bitmap.js";
import {examSpinner} from "./diagrams/spinner/render.js";
import {examPresenter} from "./diagrams/presenter/render.js";
import {examPaper} from "./diagrams/exam-paper.js";
import {comboChart} from "./charts/combo.js";
import {strata} from "./earth/strata.js";
import {trajectory} from "./physics/mechanics/trajectory.js";
import {numberLine} from "./charts/number-line.js";
import {columnChart} from "./charts/column.js";
import {inclineTrack} from "./physics/mechanics/incline.js";
import {drawingGuide} from "./drawing/guide.js";
import {indexTextOwners, collectTextSources, type TextSources} from "./print/text-source.js";
import {routeStrip} from "./diagrams/route-strip/render.js";
import {terrainProfile} from "./earth/profile/render.js";
import {seismicMap} from "./earth/seismic/render.js";
import {seismicSection} from "./earth/seismic/section.js";
import {gridMap} from "./maps/grid/render.js";
import {isolineMap} from "./earth/isoline/render.js";
import {windField} from "./earth/wind.js";
import {glassware} from "./apparatus/glass.js";
import {naturalSymbols} from "./earth/natural.js";
import {periodChart} from "./earth/period.js";
import {particleScene} from "./chemistry/particle.js";
import {orbitalBoxes} from "./chemistry/spin.js";
import {pointCloud} from "./chemistry/cloud.js";
import {radialDiagram} from "./charts/radial.js";
import {tetrahedralNet} from "./earth/tetra.js";
import {latticeNetwork} from "./chemistry/lattice.js";
import {crystalCell} from "./chemistry/crystal.js";
import {flowDiagram} from "./diagrams/flow.js";
import {DiagramPainter} from "./graphics/diagram.js";
import {intervalStrip} from "./diagrams/strip.js";
import {chromosomeSet} from "./biology/chromosome.js";
import {nerveDiagram} from "./biology/nerve.js";
import {pendulum} from "./physics/mechanics/pendulum.js";
import {railCircuit} from "./physics/electricity/rail.js";
import {transectLines} from "./maps/sections/links.js";
import {signalPlot} from "./charts/signal.js";
import {probabilityKit} from "./probability/render.js";
import {examCard} from "./diagrams/card.js";
import {symbolLegend} from "./diagrams/key.js";
import {inductionLoop} from "./physics/electricity/induction.js";
import {fieldLines} from "./physics/electricity/flux.js";
import {manometer} from "./apparatus/manometer.js";
import {contourDrawing} from "./drawing/contour.js";
import {apparatusScene} from "./apparatus/apparatus.js";
import {statePath} from "./charts/state.js";
import {oceanWave} from "./earth/ocean.js";
import {wavefronts} from "./physics/waves/wavefronts.js";
import {fringePattern} from "./physics/waves/fringe.js";
import {opticalBench} from "./physics/waves/bench.js";
import {rayDiagram} from "./physics/waves/ray.js";
import {motionTrack} from "./physics/mechanics/motion.js";
import {suspensionLab} from "./physics/suspension/render.js";
import {spectrum} from "./chemistry/spectrum.js";
import {energyLevels} from "./chemistry/energy.js";
import {fieldDiagram} from "./physics/electricity/field.js";
import {orbitSystem} from "./earth/orbit.js";
import {vesselSystem} from "./apparatus/vessel.js";
import {pedigree} from "./biology/pedigree.js";
import {circuit} from "./circuits/circuit.js";
import {plateauSeries} from "./diagrams/plateau-series.js";
import {koreaMap} from "./maps/korea-map.js";
import {worldMap} from "./maps/world-map.js";
import {barSeries} from "./charts/bar-series.js";
import {cladogram} from "./biology/cladogram.js";
import {locusTrack} from "./biology/locus-track.js";
import {sarcomere} from "./biology/sarcomere.js";
import {electronShell} from "./chemistry/electron-shell.js";
import {lipidMembrane} from "./biology/lipid-membrane.js";
import {haworth} from "./chemistry/haworth.js";
import {molecule} from "./chemistry/molecule.js";
import {table} from "./charts/table.js";
import {sectorPattern} from "./charts/sector-pattern.js";
import {nodeLink} from "./diagrams/node-link.js";
import type {Config, GroupMark, Mark, RectMark, ScaleType, Spec} from "vega";
import type {FigureMark, FigureScope, FigureSpec, IntervalEndpoint, IntervalMark} from "./types.js";
import {configureTypography} from "./print/typography.js";
import {assertFigureSchema} from "./validate.js";
import {compileIntervalAnnotation, orderAnnotationBackgrounds} from "./charts/interval-annotations.js";
import {compilePrintMark, isPrintMark} from "./print/print-marks.js";
import {bandPosition} from "./workspace/positions.js";
import {intervalGuide} from "./charts/interval-guide.js";
import {compileFraction} from "./print/fraction.js";
import {compileFootnotes} from "./print/inline-note.js";
import {ordinalCube} from "./diagrams/ordinal-cube.js";
import {timeline} from "./diagrams/timeline.js";
import {crossings} from "./graphics/crossings.js";
import {pointLinks} from "./diagrams/point-links.js";
import {wave} from "./physics/waves/wave.js";
import {setDiagram} from "./diagrams/set-diagram.js";
import {lowerPolarPie} from "./charts/polar-pie.js";
import {plotSeries, seriesLayers} from "./charts/plot-series.js";
import {plotAxis} from "./charts/plot-axis.js";
import {installGuideStyles, plotBounds, plotFrame, plotGuide, resolvePlotPositions, resolvePlotRange, swatchLegend, verticalText} from "./charts/plot.js";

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
  math?: MathScenes;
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

  // Vega gives every named mark a dataset in this scope. Reusing a
  // human-readable layer caption (two legends, two tables, etc.) must not
  // invalidate a plate. Keep the first binding and only rename collisions in
  // the compiled clone. Sibling groups may still use the same local names.
  const reserved = (scope.data ?? []).map(d => d.name);
  const declarations = new Set(reserved);
  for (const mark of scope.marks) {
    if (mark.name) {
      if (declarations.has(mark.name)) mark.name = allocate("layer");
      declarations.add(mark.name);
    }
    delete mark.locked;
    if (mark.type === "group") delete mark.parameters;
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
  const emitted = new Set(reserved);
  function emit(mark: Mark, source: FigureMark = mark) {
    // Composite marks may also generate named subparts in the parent scope.
    if (mark.name) {
      if (emitted.has(mark.name)) mark.name = allocate("part");
      emitted.add(mark.name);
    }
    for (const style of [mark.style].flat()) {
      if (typeof style === "string" && style.startsWith("kice:")) roles.add(style);
    }
    if (mark.name) previous.set(mark.name, source);
    marks.push(mark);
  }
  const sources: number[] | undefined = context.sources ? [] : undefined;
  for (const [index, mark] of scope.marks.entries()) {
    const where = path + "[" + index + "]";
    const start = marks.length;
    const {blendMode} = mark;
    delete mark.blendMode;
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
      emit(worldMap(mark, undefined, path !== "marks"), mark);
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
    } else if (mark.type === "suspensionLab") {
      emit(suspensionLab(mark), mark);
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
    } else if (mark.type === "sectionSolid") {
      emit(sectionSolid(mark,preparedFormula(context.math)), mark);
    } else if (mark.type === "probabilityKit") {
      emit(probabilityKit(mark,preparedFormula(context.math)), mark);
    } else if (mark.type === "examCard") {
      emit(examCard(mark), mark);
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
    } else if (mark.type === "routeStrip") {
      emit(routeStrip(mark), mark);
    } else if (mark.type === "terrainProfile") {
      emit(terrainProfile(mark),mark);
    } else if (mark.type === "seismicMap") {
      emit(seismicMap(mark),mark);
    } else if (mark.type === "seismicSection") {
      emit(seismicSection(mark),mark);
    } else if (mark.type === "gridMap") {
      emit(gridMap(mark),mark);
    } else if (mark.type === "isolineMap") {
      emit(isolineMap(mark), mark);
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
    } else if (mark.type === "comboChart") {
      emit(comboChart(mark), mark);
    } else if (mark.type === "mathDiagram") {
      emit(mathDiagram(mark, context.math?.get(mathKey(mark))), mark);
    } else if (mark.type === "bitmapPlate") {
      emit(bitmapPlate(mark), mark);
    } else if (mark.type === "examSpinner") {
      emit(examSpinner(mark), mark);
    } else if (mark.type === "examPresenter") {
      emit(examPresenter(mark), mark);
    } else if (mark.type === "examPaper") {
      emit(examPaper(mark), mark);
    } else if (mark.type === "bubbleChart") {
      emit(bubbleChart(mark), mark);
    } else if (mark.type === "newsClip") {
      emit(newsClip(mark), mark);
    } else if (mark.type === "examDialogue") {
      emit(examDialogue(mark), mark);
    } else if (mark.type === "radarChart") {
      emit(radarChart(mark), mark);
    } else if (mark.type === "sedimentBlock") {
      emit(sedimentBlock(mark), mark);
    } else if (mark.type === "sedimentSurface") {
      emit(sedimentSurface(mark), mark);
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
      emit(table(mark, allocate, allocateMeasurement,preparedFormula(context.math)));
    } else if (mark.type === "plateauSeries") {
      if (!scales.has(mark.x.scale) || !scales.has(mark.y.scale)) throw new TypeError(where + " requires x and y scales in scope");
      emit(plateauSeries(mark, allocate));
    } else if (mark.type === "lipidMembrane") {
      emit(lipidMembrane(mark));
    } else if (mark.type === "haworth") {
      emit(haworth(mark));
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
    // Lower after expansion so native marks, composite science plates and
    // data-bound groups can all use the same authoring property.
    if (blendMode !== undefined) {
      for (let i = start; i < marks.length; ++i) {
        const out = marks[i];
        const encode = out.encode ??= {};
        const update = encode.update ??= {};
        update.blend = {value: blendMode === "normal" ? null : blendMode};
      }
    }
    if (sources) while (sources.length < marks.length) sources.push(index);
  }
  // Derived attachment lines sit above their sibling maps. Keep them out of
  // the authored layer index so they don't enlarge individual selection boxes.
  if (scope.marks.some(m => m.type === "signalPlot" && m.transect && !m.transect.hidden))
    marks.push(...transectLines(scope.marks));
  if (sources) context.sources?.set(path, sources);
  scope.marks = orderAnnotationBackgrounds(marks, paintBefore, scope, context.config, scales);
  return scope;
}

export function compileFigure(figure: FigureSpec): Spec {
  return compileFigureInput(figure);
}

/** Resolve uncached Upmath formulas before lowering to self-contained Vega.
 * The synchronous path still accepts baked formulas and works offline. */
export async function compileFigureAsync(input: unknown): Promise<Spec> {
  const figure = assertFigureSchema(input);
  const math = await prepareMath(figure.marks ?? []);
  return compileFigureInput(figure, undefined, undefined, math);
}

// JSON file readers have an unknown input. Share one validation pass with the
// typed authoring API before either path enters the compiler.
export function compileFigureInput(input: unknown, sources?: MarkSources, labels?: TextSources, math?: MathScenes): Spec {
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
  const context = {sources, math, allocate, allocateMeasurement, roles: new Set<string>(), config: spec.config, background: spec.background};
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
