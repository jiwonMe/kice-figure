import {strata} from "./strata-schema.js";
import {trajectory} from "./trajectory-schema.js";
import {numberLine} from "./number-line-schema.js";
import {columnChart} from "./column-schema.js";
import {inclineTrack} from "./incline-schema.js";
import {drawingGuide} from "./guide-schema.js";
import {windField} from "./wind-schema.js";
import {glassware} from "./glass-schema.js";
import {naturalSymbols} from "./natural-schema.js";
import {periodChart} from "./period-schema.js";
import {particleScene} from "./particle-schema.js";
import {orbitalBoxes} from "./spin-schema.js";
import {pointCloud} from "./cloud-schema.js";
import {radialDiagram} from "./radial-schema.js";
import {tetrahedralNet} from "./tetra-schema.js";
import {latticeNetwork} from "./lattice-schema.js";
import {crystalCell} from "./crystal-schema.js";
import {flowDiagram} from "./flow-schema.js";
import {intervalStrip} from "./strip-schema.js";
import {chromosomeSet} from "./chromosome-schema.js";
import {nerveDiagram} from "./nerve-schema.js";
import {pendulum} from "./pendulum-schema.js";
import {railCircuit} from "./rail-schema.js";
import {signalPlot} from "./signal-schema.js";
import {symbolLegend} from "./key-schema.js";
import {inductionLoop} from "./induction-schema.js";
import {fieldLines} from "./flux-schema.js";
import {manometer} from "./manometer-schema.js";
import {contourDrawing} from "./contour-schema.js";
import {apparatusScene} from "./apparatus-schema.js";
import {statePath} from "./state-schema.js";
import {oceanWave} from "./ocean-schema.js";
import {wavefronts} from "./wave-schema.js";
import {fringePattern} from "./fringe-schema.js";
import {opticalBench} from "./bench-schema.js";
import {rayDiagram} from "./ray-schema.js";
import {motionTrack} from "./motion-schema.js";
import {spectrum} from "./spectrum-schema.js";
import {energyLevels} from "./energy-schema.js";
import {fieldDiagram} from "./field-schema.js";
import {orbitSystem} from "./orbit-schema.js";
import {vesselSystem} from "./vessel-schema.js";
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
  columnChart,
  numberLine,
  trajectory,
  strata,
  inclineTrack,
  drawingGuide,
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
