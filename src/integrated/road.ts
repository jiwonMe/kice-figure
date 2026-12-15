import type {Panel} from "../authoring/model.js";
import type {SampleTrace, SignalKnot} from "../charts/signal-types.js";
import {experiment, fixed, type Experiment} from "../physics/suspension/model.js";
import {measurements} from "../physics/suspension/measurements.js";
import {curves, domain, type Curve} from "../physics/suspension/plots.js";
import {scene, sceneHeight, sceneWidth} from "../physics/suspension/scene.js";
import {makeLab, type SuspensionLabMark} from "../physics/suspension/types.js";
import {carPart} from "../physics/suspension/vehicle.js";
import {stackPanels} from "./assembly.js";
import {heading} from "./model.js";
import {Picture} from "./picture.js";
import {resultGraph, resultTable, withReading} from "./results.js";

export const roadOutputs = {
  all: "그림 · 그래프 · 표", both: "그림과 그래프", scene: "그림만", graphs: "그래프만",
  table: "결과표만", results: "그래프와 표",
};
export type RoadLayout = keyof typeof roadOutputs;
// Layout belongs to the assembly, never to a saved standalone suspensionLab.
export type RoadDraft = SuspensionLabMark & {layout?: RoadLayout};
export const initialRoad = (): RoadDraft => ({...makeLab(300, 156), layout: "all"});
export const roadSceneName = "차량과 현가장치";

function vehicle(m: RoadDraft, result: Experiment): Panel {
  const p = new Picture();
  const {parts, lines, labels, detail} = scene(m, result.current, m.time);
  p.component(roadSceneName, inner => {
    parts.forEach(({paths, at}, i) => inner.use(carPart(paths, at, ["뒷바퀴", "앞바퀴", "차체"][i])));
    for (const {part, d, pen, fill, stroke, dash} of lines) {
      if (part === "용수철") {
        inner.use({type: "drawingGuide", name: part, x: 0, y: 0, guides: [
          {kind: "spring", from: {x: 715, y: detail.top}, to: {x: 715, y: detail.bottom},
            coils: 6, radius: 11, lead: 7, strokeWidth: pen},
        ]});
      } else if (part !== "차속") {
        inner.part(part, () => inner.path(d, pen, fill, stroke, dash));
      }
    }
    if (m.speed) inner.use({type: "drawingGuide", name: "차속", x: 0, y: 0,
      guides: [{kind: "arrow", from: {x: 456, y: 96}, to: {x: 558, y: 96}, headSize: 14, strokeWidth: 2}]});
    for (const a of labels) inner.label(a.x, a.y, a.text, a.size, a.align);
    inner.label(8, 26, fixed(m.time, 3) + " s", 19, "left");
  });
  return {width: sceneWidth, height: sceneHeight, marks: p.finish()};
}

function trace(c: Curve, values: Float64Array, ref: boolean): SampleTrace {
  const knots: SignalKnot[] = [];
  let gap = false;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    // A pole of the undamped transfer function must not turn into a
    // horizontal segment along the top or a non-finite document value.
    if (v > c.hi || !Number.isFinite(v)) { gap = true; continue; }
    knots.push({x: i / c.rate, y: +v.toPrecision(9), ...(gap && {breakBefore: true})});
    gap = false;
  }
  return {kind: "curve", id: ref ? "reference" : "current", name: ref ? "기준" : "현재", knots,
    strokeWidth: ref ? 1.7 : 2.05, ...(ref && {dash: [7, 4], stroke: "#777"})};
}

function responsePlots(m: RoadDraft, result: Experiment) {
  const d = domain(m), timed = m.view === "time";
  const marks = curves(m, result).map((c, i) => resultGraph(i, {
    title: heading(c), horizontal: timed ? "시간 (s)" : "진동수 (Hz)",
    axis: {from: d.start, to: d.end}, xs: d.ticks,
    scale: {min: c.lo, max: c.hi, ticks: timed ? [-c.hi, -c.hi / 2, c.hi / 2, c.hi] :
      [c.hi / 4, c.hi / 2, c.hi * 3 / 4, c.hi]},
    series: [...c.reference ? [trace(c, c.reference, true)] : [], trace(c, c.values, false)],
  }));
  return {width: sceneWidth, height: 230, marks};
}

export function roadPanel(m: RoadDraft): Panel {
  return roadFrames(m)(m.time);
}

/** Solve once per set of conditions. Playback updates the mechanism and
 * both time cursors without resampling curves or replacing the saved group. */
export function roadFrames(m: RoadDraft) {
  const result = experiment(m), layout = m.layout ?? m.output ?? "both";
  const scene = ["all", "both", "scene"].includes(layout);
  const plots = ["all", "both", "graphs", "results"].includes(layout) ? responsePlots(m, result) : undefined;
  let table: Panel | undefined;
  if (["all", "results", "table"].includes(layout)) {
    const readings = measurements(m, result);
    const data = [["현재", ...readings.map(q => q.value)]];
    if (m.compare) data.push(["기준", ...readings.map(q => q.reference ?? "—")]);
    table = resultTable("노면 응답 결과표", ["차량", ...readings.map(heading)], data);
  }
  return (time: number) => {
    const panels: Panel[] = [];
    if (scene) panels.push(vehicle({...m, time}, result));
    if (plots) panels.push(m.view === "time" ? {...plots, marks: plots.marks.map(g => withReading(g, time))} : plots);
    if (table) panels.push(table);
    return stackPanels(panels);
  };
}
