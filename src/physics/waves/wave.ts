import type {SignalRef, Transforms} from "vega";
import type {WaveTransform} from "../../types.js";

const expression = (p: number | SignalRef) => typeof p === "number" ? String(p) : "(" + p.signal + ")";

// Sample in integer steps so both ends lie at the authored coordinates even for partial cycles.
export function wave(transform: WaveTransform, index: string): Transforms[] {
  const {as: [x, y]} = transform;
  while (index === x || index === y) index += "_";
  const [start, end, period, amplitude, offset, phase] =
    [transform.start, transform.end, transform.period, transform.amplitude ?? 1, transform.offset ?? 0, transform.phase ?? 0].map(expression);
  const count = `min(65536, ceil(48 * abs((${end} - ${start}) / ${period})))`;
  const step = "datum[" + JSON.stringify(index) + "]";
  return [
    {type: "sequence", as: index, start: 0, stop: {signal: `${period} > 0 ? 1 + ${count} : 0`}},
    {type: "formula", as: x, expr: `${step} === ${count} ? ${end} : ${start} + (${end} - ${start}) * ${step} / max(1, ${count})`},
    {type: "formula", as: y, expr: `${offset} + ${amplitude} * cos(2 * PI * ((datum[${JSON.stringify(x)}] - ${start}) / ${period} + ${phase}))`}
  ];
}
