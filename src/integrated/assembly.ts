import type {Panel} from "../authoring/model.js";
import {type ExperimentId, type LabState} from "./catalog.js";
import {type Run, simulate} from "./model.js";
import {type Diagram, Picture, sceneHeight, sceneWidth} from "./picture.js";
import {graphs, readingsTable, withReading} from "./results.js";
import {density, sampling, spectrum} from "./measurement.js";
import {conductivity, light} from "./electric.js";
import {quake, climate, power} from "./environment.js";
import {fall, impact} from "./motion.js";
import {induction} from "./induction.js";
import {osmosis} from "./osmosis.js";
import {selection, population, enzyme} from "./life.js";
import {heat, neutral, redox} from "./change-pictures.js";

const scenes = {
  density, sampling, spectrum, conductivity, quake, fall, impact, osmosis, enzyme,
  selection, redox, neutral, heat, population, climate, induction, power, light,
} satisfies Record<ExperimentId, Diagram>;

export function assemble(state: LabState, run: Run) {
  const p = new Picture();
  scenes[state.experiment](p, state.settings, state.position, run.read(state.position), run);
  return {width: sceneWidth, height: sceneHeight, marks: p.finish(), targets: p.targets, backdrop: p.backdrop};
}

export function laboratoryPanel(state: LabState): Panel {
  return laboratoryFrames(state)(state.position);
}

/** All frames in a run have identical axes and series. Only their reading,
 * the equipment and any automatic rows follow the clock. */
export function laboratoryFrames(state: LabState) {
  const {experiment: id, output, settings, baseline} = state;
  const run = simulate(id, settings);
  const plots = ["all", "results", "graphs"].includes(output) ? graphs(id, run, baseline && simulate(id, baseline)) : undefined;
  return (position: number) => {
    const current = {...state, position}, panels: Panel[] = [];
    const scene = output === "all" || output === "scene" ? assemble(current, run) : undefined;
    if (scene) panels.push(scene);
    if (plots) panels.push({...plots, marks: plots.marks.map(m => withReading(m, position))});
    if (["all", "results", "table"].includes(output)) panels.push(readingsTable(current, run));
    return {...stackPanels(panels), backdrop: scene?.backdrop};
  };
}

export function stackPanels(panels: Panel[]): Panel {
  let height = 0;
  const marks = panels.flatMap(panel => {
    if (height) height += 14;
    // Only table and signalPlot panels can follow the apparatus.
    const marks = height ? panel.marks.map(m =>
      m.type === "table" || m.type === "signalPlot" ? {...m, y: m.y + height} : m) : panel.marks;
    height += panel.height;
    return marks;
  });
  return {width: sceneWidth, height, marks};
}
