import { t } from "../../i18n/index.js";
import {laboratoryPanel} from "../../integrated/assembly.js";
import {assetFor, definition, experimentIds, outputs, topic, type Control, type ExperimentId, type LabState} from "../../integrated/catalog.js";
import {heading, positionAt} from "../../integrated/model.js";
import {choice, ensure, flag, numberField, numbers, optional, type Fields} from "../fields.js";
import {defineTool, type Call} from "../model.js";

export const maxReadings = 8;
function field(c: Control, prefix = "") {
  const name = prefix + heading(c);
  if (c.options) return choice(name, Object.fromEntries(c.options.map((v, i) => [i, v])), String(c.initial));
  return {...numberField(name, c.initial, c.min, c.max, Number.isInteger(c.step)), slider: c.step};
}

export function experimentFields(id: ExperimentId) {
  const {axis, controls} = definition(id);
  const fields: Fields = {};
  for (const c of controls) fields[c.key] = field(c);
  fields.position = {...numberField(heading(axis), axis.initial, axis.from, axis.to, axis.discrete),
    slider: (axis.to - axis.from) / axis.intervals};
  fields.output = choice("삽입할 요소", outputs, "all");
  fields.readings = optional(numbers("표에 기록할 지점", [], 0, maxReadings));
  fields.compare = flag("기준과 비교", false);
  for (const c of controls) fields["ref_" + c.key] = {...field(c, "기준 "), optional: true};
  return fields;
}

export function decodeLab(id: ExperimentId, args: Call["args"]): LabState {
  const {controls} = definition(id);
  const values = (prefix: string) => Object.fromEntries(controls.map(c => {
    const n = Number(args[prefix + c.key] ?? c.initial);
    ensure(Number.isFinite(n) && n >= c.min && n <= c.max, t('{0} 범위를 확인해 주세요.', c.label));
    ensure(c.key !== "ions" || n % 2 === 0, t('처음 양이온 수는 짝수로 입력하세요.'));
    return [c.key, n];
  }));
  const readings = args.readings as number[] | undefined;
  if (readings) ensure(readings.every(x => positionAt(id, x) === x), t('실험 범위 안의 측정 지점을 입력하세요.'));
  return {experiment: id, settings: values(""), position: positionAt(id, Number(args.position)),
    output: (args.output ?? "all") as LabState["output"], ...(args.compare && {baseline: values("ref_")}),
    ...(readings?.length && {readings})};
}

// These tools are addressed by the editor's linked groups. Keeping their
// control fields out of the suggestion list avoids 18 copies of the same UI.
export const experimentTools = experimentIds.map(id => {
  const {title, question, tryIt} = definition(id);
  return defineTool({id: assetFor(id), title, subject: "science", topic: topic(id),
    description: question, example: tryIt, match: /$^/, fields: experimentFields(id),
    draw: args => laboratoryPanel(decodeLab(id, args))});
});
