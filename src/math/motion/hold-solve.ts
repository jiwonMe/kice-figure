import { t as tr } from "../../i18n/index.js";
import type {TraceArm} from "./locus.js";
import {measure} from "./measure.js";
import type {Source} from "../source.js";
import type {MathDiagramMark} from "../types.js";
import type {MotionRequest, Response} from "./solve.js";
import {inputWriter, snapSliders, type Drive, type Input} from "./inputs.js";
import {solvedSource} from "../relations/solve.js";
import {holdSystem} from "./hold-system.js";

const deviation = (a: number[], b: number[]) => a.slice(2).map((p, i) => p - b[i + 2]);
const norm = (a: number[]) => Math.hypot(...a);
const advance = (values: number[], delta: number[], t: number, inputs: Input[]) =>
  values.map((v, i) => {
    const q = inputs[i];
    return Math.min(q.hi ?? Infinity, Math.max(q.lo ?? -Infinity, v + t * delta[i]));
  });

function heldProbe(s: Source, width: number, id: string, drive: Drive) {
  const ids = [id, ...drive.held!],
    inputs = drive.inputs;
  const values = inputs.map((q) => q.value);
  let sample = measure(s, width, ids, inputs);
  let point = sample(values);
  if (!point) {
    sample = measure(s, width, ids, inputs, true);
    point = sample(values);
  }
  return point && {point, values, sample, inputs};
}
/** Estimate rank on the construction worker. With two effective variables
 * the same point can still have only one available axis, or none. */
export function studyHold(s: Source, width: number, id: string, d: Drive): Drive {
  const model = heldProbe(s, width, id, d);
  if (!model) return {...d, inactive: true, axis: null};
  const {point, values, sample, inputs} = model;
  const {axis, rank, step} = holdSystem(inputs, values, point, sample);
  if (!rank) return {...d, axis, inactive: true, contributors: []};
  const fixed = point.slice(2).map(() => 0);
  const dx = step(fixed, [1, 0]),
    dy = step(fixed, [0, 1]);
  const contributors = [...new Set(inputs.flatMap((q, i) => (Math.hypot(dx[i], dy[i]) > 1e-8 ? [q.owner] : [])))];
  return {...d, axis, inactive: false, contributors};
}

export function solveHeldMotion(s: Source, m: MathDiagramMark, req: MotionRequest, d: Drive): Response {
  const id = req.ids[0],
    probe = heldProbe(s, m.width, id, d);
  if (!probe) throw Error(tr('고정할 점의 위치를 확인할 수 없습니다.'));
  return heldStep(s, m, req, d, probe);
}
function heldStep(
  s: Source,
  m: MathDiagramMark,
  req: MotionRequest,
  d: Drive,
  probe: NonNullable<ReturnType<typeof heldProbe>>,
  capture?: (p: number[]) => void,
): Response {
  const id = req.ids[0];
  const {point: start, values: original, sample, inputs} = probe;
  const goal = [
    req.coordinates === "y" ? undefined : start[0] + req.delta.x,
    req.coordinates === "x" ? undefined : start[1] + req.delta.y,
  ];
  const residual = (p: number[]) =>
    goal.map((x, i) => (x == null ? undefined : x - p[i])) as [number | undefined, number | undefined];
  const error = (p: number[]) => Math.hypot(...residual(p).map((v) => v ?? 0));
  const gap = (p: number[]) => norm(deviation(p, start));
  const threshold = req.coordinates ? 1e-7 : 0.00001;
  const tolerance = 1e-6;
  const idle = (): Response => ({
    dsl: m.dsl,
    distance: 0,
    error: error(start),
    detail: tr("{0} · 남은 이동 방향을 확인하세요", d.caption!),
  });
  let values = original,
    current = start;
  const passes = Math.min(req.coordinates ? 16 : 10, Math.max(4, Math.floor(110 / (inputs.length + 1))));
  const score = (p: number[]) => error(p) ** 2 + 16 * gap(p) ** 2;
  for (let i = 0; i < passes && score(current) > threshold ** 2; i++) {
    const {rank, step} = holdSystem(inputs, values, current, sample);
    if (!i && !rank) return idle();
    const diff = step(deviation(start, current), residual(current));
    let accepted = false;
    for (const t of [1, 0.5, 0.25, 0.1, 0.025]) {
      const trial = advance(values, diff, t, inputs);
      if (!trial.every(Number.isFinite) || trial.every((v, i) => v === values[i])) break;
      const p = sample(trial);
      if (!p || score(p) >= score(current) * (1 - 1e-10)) continue;
      values = trial;
      current = p;
      accepted = true;
      break;
    }
    if (!accepted) break;
  }
  // A quantized slider may need a compensating motion of the OTHER
  // inputs. Keep its snapped value fixed during the final correction.
  const frozen = new Set<number>();
  if (!req.coordinates && inputs.some((v) => v.step)) {
    values = snapSliders(inputs, values);
    const p = sample(values);
    if (!p) return idle();
    current = p;
    inputs.forEach((v, i) => {
      if (v.step) frozen.add(i);
    });
  }
  for (let i = 0; i < 6 && gap(current) > tolerance * 0.1; i++) {
    const delta = holdSystem(inputs, values, current, sample, frozen).step(deviation(start, current));
    let accepted = false;
    for (const t of [1, 0.5, 0.125]) {
      const next = advance(values, delta, t, inputs);
      const at = sample(next);
      if (!at || gap(at) >= gap(current)) continue;
      current = at;
      values = next;
      accepted = true;
      break;
    }
    if (!accepted) break;
  }
  if (gap(current) > tolerance || error(current) >= error(start)) return idle();
  // Prefer short literals for exact entry (e.g. 1/5). A fresh probe
  // below rejects rounding that would displace either construction.
  const clean = values.map((n, i) => {
    if (Math.abs(n - original[i]) < 1e-10) return original[i];
    for (let digits = 0; digits <= 8; digits++) {
      const rounded = Number(n.toFixed(digits));
      if (
        Math.abs(rounded - n) < 1e-10 &&
        rounded >= (inputs[i].lo ?? -Infinity) &&
        rounded <= (inputs[i].hi ?? Infinity)
      )
        return rounded;
    }
    return Number(n.toPrecision(13));
  });
  const measured = sample(clean);
  if (measured && gap(measured) <= tolerance && error(measured) <= error(current) + 1e-7) {
    current = measured;
    values = clean;
  }
  const distance = Math.hypot(current[0] - start[0], current[1] - start[1]);
  if (distance < threshold) return idle();
  capture?.(current);
  const dsl = capture ? m.dsl : solvedSource(inputWriter(s, inputs)(values));
  return {dsl, distance, error: error(current), detail: tr("{0} · {1} 이동", d.caption!, id)};
}

/** Short screen-space guides use the same constrained solve as a drag.
 * In particular, keeping a second tangency still allows a circular arc.
 * A blocked side gets no fictitious continuation. */
export function traceHold(s: Source, m: MathDiagramMark, id: string, d: Drive, zoom: number): TraceArm[] | undefined {
  const axis = d.axis,
    frame = s.frame;
  if (!axis || !frame || !(zoom > 0) || d.inputs.length > 10) return;
  const probe = heldProbe(s, m.width, id, d);
  if (!probe) return;
  const [x, y] = probe.point;
  const arms: TraceArm[] = [];
  for (const sign of [-1, 1]) {
    const points = [{x, y}];
    for (const pixels of [8, 16, 25, 35]) {
      const t = (sign * pixels) / zoom;
      const before = points.at(-1)!;
      const trial = heldStep(s, m, {ids: [id], frame, delta: {x: axis.x * t, y: axis.y * t}}, d, probe, (p) => {
        const dist = Math.hypot(before.x - p[0], before.y - p[1]) * zoom;
        const forward = sign * ((p[0] - before.x) * axis.x + (p[1] - before.y) * axis.y);
        if (dist > 0.55 && dist < 15 && forward > 0) points.push({x: p[0], y: p[1]});
      });
      if (points.at(-1) === before || trial.error * zoom > 12) break;
    }
    if (points.length > 1) arms.push({points, end: points.length === 5 ? "more" : "unknown"});
  }
  return arms;
}
