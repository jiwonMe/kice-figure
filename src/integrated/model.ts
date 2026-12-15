import {definition, type ExperimentId, type Settings} from "./catalog.js";
import {foundations} from "./foundations.js";
import {systems} from "./systems.js";
import {changes} from "./changes.js";
import {energy} from "./energy.js";

export type Values = [number, number, number, number];
export type Quantity = {
  label: string; unit: string; digits: number;
  step?: boolean;
  available?: (position: number) => boolean;
};
export type Event = {at: number; label: string};
export interface Run {
  quantities: [Quantity, Quantity, Quantity, Quantity];
  read(position: number): Values;
  events: Event[];
  /** Extra abscissae at discontinuities, extrema or narrow peaks. */
  knots?: number[];
  note(position: number, values: Values): string;
}
export type Model = (settings: Settings) => Run;

const models = {...foundations, ...systems, ...changes, ...energy} satisfies Record<ExperimentId, Model>;
export function simulate(id: ExperimentId, settings: Settings): Run {
  return models[id](settings);
}

export function positionAt(id: ExperimentId, n: number) {
  const a = definition(id).axis;
  const x = Math.min(a.to, Math.max(a.from, n));
  return a.discrete ? Math.round(x) : x;
}
export function atFraction(id: ExperimentId, fraction: number) {
  const {from, to} = definition(id).axis;
  return positionAt(id, from + (to - from) * fraction);
}
export function fractionAt(id: ExperimentId, position: number) {
  const {from, to} = definition(id).axis;
  return (position - from) / (to - from);
}
export function positions(id: ExperimentId, ...runs: (Run | undefined)[]) {
  const {from, to, intervals} = definition(id).axis;
  const xs = Array.from({length: intervals + 1}, (_, i) => from + (to - from) * i / intervals);
  for (const run of runs) if (run) {
    xs.push(...run.events.map(e => e.at), ...run.knots ?? []);
  }
  const sorted = xs.filter(x => x >= from && x <= to).sort((a, b) => a - b);
  return sorted.filter((x, i) => !i || x - sorted[i - 1] > 1e-10);
}
export function formatPosition(id: ExperimentId, x: number) {
  if (id === "light") {
    const minute = Math.floor(60 * x + 1e-8);
    return String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
  }
  const {unit, discrete} = definition(id).axis;
  const digits = discrete ? 0 : id === "induction" || id === "sampling" ? 3 :
    id === "fall" || id === "neutral" || id === "quake" ? 2 : 1;
  return x.toFixed(digits) + (unit ? " " + unit : "");
}
export function formatted(q: Quantity, value: number, position: number) {
  if (q.available && !q.available(position)) return "—";
  // Weak conduction and an open circuit should not both read 0.000.
  if (q.digits === 3 && ["mA", "mW", "mS"].includes(q.unit) && value !== 0 && Math.abs(value) < 0.001)
    return value.toExponential(1);
  return value.toFixed(q.digits).replace(/^-0(?=\.0+$|$)/, "0");
}
export function heading(q: {label: string; unit: string}) {
  return q.label + (q.unit && q.label !== q.unit ? " (" + q.unit + ")" : "");
}
export function toCsv(id: ExperimentId, settings: Settings, baseline?: Settings) {
  const {axis, controls} = definition(id);
  const current = simulate(id, settings), ref = baseline && simulate(id, baseline);
  const columns = (run: Run, prefix = "") => [
    ...run.quantities.map(q => prefix + heading(q)), ...controls.map(c => prefix + heading(c)),
  ];
  const rows = [[heading(axis), ...columns(current), ...ref ? columns(ref, "기준 ") : []].join(",")];
  const numeric = (x: number) => +x.toPrecision(10);
  const values = (run: Run, inputs: Settings, x: number) => [
    ...run.read(x).map((v, i) => run.quantities[i].available?.(x) === false ? "" : numeric(v)),
    ...controls.map(c => c.options?.[inputs[c.key]] ?? inputs[c.key]),
  ];
  for (const x of positions(id, current, ref)) {
    rows.push([numeric(x), ...values(current, settings, x), ...ref && baseline ? values(ref, baseline, x) : []].join(","));
  }
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}
