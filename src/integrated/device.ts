import {numberField} from "../authoring/fields.js";
import {defineTool} from "../authoring/model.js";
import {bind} from "./bind.js";
import {Picture} from "./picture.js";
import {limit} from "./common.js";

type Instrument = {
  id: string; title: string; width: number; height: number;
  label: string; min: number; max: number; step: number; initial: number;
};

/** Both the parts shelf and the lab call the same local-coordinate drawing.
 * A detached instrument keeps its own control and its editable ink layers. */
export function instrumentDevice(options: Instrument, draw: (p: Picture, reading: number) => void) {
  const {id, title, width, height, label, min, max, step, initial} = options;
  const fields = {reading: {...numberField(label, initial, min, max), slider: step}};
  const panel = (reading: number) => {
    const inner = new Picture();
    draw(inner, reading);
    return {width, height, marks: inner.finish()};
  };
  const tool = defineTool({id, title, subject: "science", topic: "실험 부품", description: label,
    example: title, match: /$^/, fields, draw: ({reading}) => panel(reading)});
  function place(p: Picture, x: number, y: number, value: number, name = title) {
    const reading = limit(value, min, max);
    const spec = bind(id, name, label, fields, {reading});
    p.use({type: "group", name, parameters: {spec, scale: 1}, marks: panel(reading).marks,
      encode: {update: {x: {value: x}, y: {value: y}}}});
  }
  return {tool, place, width, height};
}
