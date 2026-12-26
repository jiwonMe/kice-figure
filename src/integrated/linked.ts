import { t } from "../i18n/index.js";
import {isLinked, linkedObject, previewLayers, redrawGroup, type LinkedGroup} from "../authoring/custom/object.js";
import type {Node, ToolSpec} from "../authoring/custom/spec.js";
import {decodeLab, experimentFields} from "../authoring/science/experiments.js";
import {decodeRoad, roadTool} from "../authoring/science/road.js";
import {bind} from "./bind.js";
import {sceneWidth} from "../physics/suspension/scene.js";
import {assetFor, definition, experimentFor, type LabState} from "./catalog.js";
import {roadFrames, type RoadDraft} from "./road.js";
import {laboratoryFrames} from "./assembly.js";

type ExperimentGroup = LinkedGroup & {parameters: {spec: {elements: {assembly: Node}}}};

/** Only control values and bindings go into parameters. The result is a
 * regular group of library objects which still prints without this tool. */
export function laboratoryInputs(lab: LabState): ToolSpec["state"] {
  const {controls} = definition(lab.experiment);
  const state: ToolSpec["state"] = {position: lab.position, output: lab.output, compare: !!lab.baseline,
    readings: lab.readings ?? []};
  for (const c of controls) {
    const value = (n: number) => c.options ? String(n) : n;
    state[c.key] = value(lab.settings[c.key]);
    state["ref_" + c.key] = value(lab.baseline?.[c.key] ?? lab.settings[c.key]);
  }
  return state;
}

export function laboratorySpec(lab: LabState): ToolSpec {
  const id = lab.experiment, {title, question} = definition(id);
  return bind(assetFor(id), title, question, experimentFields(id), laboratoryInputs(lab));
}

export function isLaboratory(mark: unknown): mark is ExperimentGroup {
  return isLinked(mark) && !!experimentFor(mark.parameters.spec.elements.assembly?.type ?? "");
}
export function laboratoryState(mark: LinkedGroup) {
  const {spec} = mark.parameters;
  const id = experimentFor(spec.elements.assembly?.type ?? "");
  if (!id) throw Error(t('통합과학 실험을 찾을 수 없습니다.'));
  return decodeLab(id, spec.state);
}
export function laboratoryObject(state: LabState, center?: {x: number; y: number}, page?: {width: number; height: number}) {
  const at = center ?? (page && {x: page.width / 2, y: page.height / 2});
  return linkedObject(laboratorySpec(state), at, page).mark;
}
export function updateLaboratory(group: LinkedGroup, state: LabState) {
  return redrawGroup(group, laboratorySpec(state)).mark;
}

export function playbackFrames(group: LinkedGroup) {
  if (isRoadLab(group)) {
    const state = roadSettings(group), frame = roadFrames(state);
    const preview = previewLayers(group, frame(state.time));
    return (time: number) => preview(frame(time));
  }
  const state = laboratoryState(group);
  const frame = laboratoryFrames(state);
  const before = frame(state.position), preview = previewLayers(group, before);
  return (position: number) => {
    const next = frame(position);
    const retain = next.backdrop?.key === before.backdrop?.key ? before.backdrop?.count : 0;
    return preview(next, retain);
  };
}

export function roadInputs(m: RoadDraft): ToolSpec["state"] {
  const {mass, stiffness, dampingRatio, road, speed, heightMm, lengthM, gapM, time, view, compare, reference} = m;
  return {
    mass, stiffness, dampingRatio, road, speed, heightMm, lengthM, gapM, time, view, compare,
    output: m.layout ?? m.output ?? "both",
    ref_mass: reference.mass, ref_stiffness: reference.stiffness, ref_dampingRatio: reference.dampingRatio,
  };
}

function roadSpec(m: RoadDraft): ToolSpec {
  return bind(roadTool.id, roadTool.title, roadTool.description, roadTool.fields, roadInputs(m));
}

export function isRoadLab(mark: unknown): mark is ExperimentGroup {
  return isLinked(mark) && mark.parameters.spec.elements.assembly?.type === roadTool.id;
}

export function roadSettings(group: LinkedGroup): RoadDraft {
  const width = sceneWidth * group.parameters.scale;
  return {...decodeRoad(group.parameters.spec.state), width, strokeWidth: width / 600, fontSize: width / 50};
}

export function roadObject(m: RoadDraft, center?: {x: number; y: number}, page?: {width: number; height: number}) {
  const at = center ?? (page && {x: page.width / 2, y: page.height / 2});
  return linkedObject(roadSpec(m), at, page).mark;
}

export function updateRoad(group: LinkedGroup, m: RoadDraft) {
  return redrawGroup(group, roadSpec(m)).mark;
}
