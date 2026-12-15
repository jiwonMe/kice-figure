import {sectionSolid} from "./math/section-schema.js";
import {probabilityKit} from "./math/probability-schema.js";
import {mathDiagram} from "./math/math-schema.js";
import {sedimentSurface} from "./earth/sediment-surface-schema.js";
import {sedimentBlock} from "./earth/sediment-block-schema.js";
import {radarChart} from "./charts/radar-schema.js";
import {newsClip} from "./diagrams/news-schema.js";
import {examDialogue} from "./diagrams/exam-dialogue-schema.js";
import {bubbleChart} from "./charts/bubble-schema.js";
import {bitmapPlate} from "./illustration/bitmap-schema.js";
import {examSpinner} from "./diagrams/spinner-schema.js";
import {examPresenter} from "./diagrams/presenter-schema.js";
import {examPaper} from "./diagrams/exam-paper-schema.js";
import {comboChart} from "./charts/combo-schema.js";
import {strata} from "./earth/strata-schema.js";
import {trajectory} from "./physics/mechanics/trajectory-schema.js";
import {numberLine} from "./charts/number-line-schema.js";
import {columnChart} from "./charts/column-schema.js";
import {inclineTrack} from "./physics/mechanics/incline-schema.js";
import {drawingGuide} from "./drawing/guide-schema.js";
import {routeStrip} from "./diagrams/route-strip-schema.js";
import {terrainProfile} from "./earth/profile-schema.js";
import {seismicMap,seismicSection} from "./earth/seismic-schema.js";
import {gridMap} from "./maps/grid-schema.js";
import {isolineMap} from "./earth/isoline-schema.js";
import {windField} from "./earth/wind-schema.js";
import {glassware} from "./apparatus/glass-schema.js";
import {naturalSymbols} from "./earth/natural-schema.js";
import {periodChart} from "./earth/period-schema.js";
import {particleScene} from "./chemistry/particle-schema.js";
import {orbitalBoxes} from "./chemistry/spin-schema.js";
import {pointCloud} from "./chemistry/cloud-schema.js";
import {radialDiagram} from "./charts/radial-schema.js";
import {tetrahedralNet} from "./earth/tetra-schema.js";
import {latticeNetwork} from "./chemistry/lattice-schema.js";
import {crystalCell} from "./chemistry/crystal-schema.js";
import {flowDiagram} from "./diagrams/flow-schema.js";
import {intervalStrip} from "./diagrams/strip-schema.js";
import {chromosomeSet} from "./biology/chromosome-schema.js";
import {nerveDiagram} from "./biology/nerve-schema.js";
import {pendulum} from "./physics/mechanics/pendulum-schema.js";
import {railCircuit} from "./physics/electricity/rail-schema.js";
import {signalPlot} from "./charts/signal-schema.js";
import {examCard} from "./diagrams/card-schema.js";
import {symbolLegend} from "./diagrams/key-schema.js";
import {inductionLoop} from "./physics/electricity/induction-schema.js";
import {fieldLines} from "./physics/electricity/flux-schema.js";
import {manometer} from "./apparatus/manometer-schema.js";
import {contourDrawing} from "./drawing/contour-schema.js";
import {apparatusScene} from "./apparatus/apparatus-schema.js";
import {statePath} from "./charts/state-schema.js";
import {oceanWave} from "./earth/ocean-schema.js";
import {wavefronts} from "./physics/waves/wave-schema.js";
import {fringePattern} from "./physics/waves/fringe-schema.js";
import {opticalBench} from "./physics/waves/bench-schema.js";
import {rayDiagram} from "./physics/waves/ray-schema.js";
import {suspensionLab} from "./physics/suspension-schema.js";
import {motionTrack} from "./physics/mechanics/motion-schema.js";
import {spectrum} from "./chemistry/spectrum-schema.js";
import {energyLevels} from "./chemistry/energy-schema.js";
import {fieldDiagram} from "./physics/electricity/field-schema.js";
import {orbitSystem} from "./earth/orbit-schema.js";
import {vesselSystem} from "./apparatus/vessel-schema.js";
import {annotations, base, id, layout, list, number, object, position, positive, text} from "./diagram-schema.js";

const pedigree = object(
  {
    type: {const: "pedigree"},
    ...layout,
    annotations,
    size: positive,
    labelGap: number,
    gray: id,
    generations: list(number, 1),
    symbols: list(
      object(
        {
          id,
          shape: {enum: ["square", "circle"]},
          pattern: {enum: ["plain", "gray", "grid", "hatch"]},
          title: text,
          divisions: {type: "integer", minimum: 2, maximum: 32},
        },
        ["id", "shape", "pattern", "title"],
      ),
      1,
    ),
    members: list(
      object(
        {
          id,
          x: number,
          generation: {type: "integer", minimum: 0},
          symbol: id,
          label: text,
        },
        ["id", "x", "generation", "label"],
      ),
      1,
    ),
    families: list(
      object(
        {
          parents: {...list(id, 2), maxItems: 2, uniqueItems: true},
          children: {...list(id), uniqueItems: true},
          branch: {type: "number", exclusiveMinimum: 0, exclusiveMaximum: 1},
        },
        ["parents", "children"],
      ),
    ),
    legend: object({...position, size: positive, rowHeight: positive, gap: number, fontSize: positive}, ["x", "y"]),
  },
  [...base, "size", "generations", "symbols", "members", "families"],
);

export const scienceDefinitions = {
  suspensionLab,
  routeStrip,
  terrainProfile,
  seismicMap,
  seismicSection,
  columnChart,
  numberLine,
  trajectory,
  strata,
  comboChart,
  mathDiagram,
  sectionSolid,
  probabilityKit,
  bitmapPlate,
  examSpinner,
  examPresenter,
  examPaper,
  bubbleChart,
  newsClip,
  examDialogue,
  radarChart,
  sedimentBlock,
  sedimentSurface,
  inclineTrack,
  drawingGuide,
  gridMap,
  isolineMap,
  windField,
  glassware,
  naturalSymbols,
  periodChart,
  particleScene,
  orbitalBoxes,
  pointCloud,
  radialDiagram,
  tetrahedralNet,
  latticeNetwork,
  crystalCell,
  flowDiagram,
  intervalStrip,
  chromosomeSet,
  nerveDiagram,
  pendulum,
  railCircuit,
  signalPlot,
  examCard,
  symbolLegend,
  inductionLoop,
  fieldLines,
  manometer,
  contourDrawing,
  apparatusScene,
  statePath,
  oceanWave,
  wavefronts,
  fringePattern,
  opticalBench,
  rayDiagram,
  motionTrack,
  spectrum,
  energyLevels,
  fieldDiagram,
  pedigree,
  vesselSystem,
  orbitSystem,
};
