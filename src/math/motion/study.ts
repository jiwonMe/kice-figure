import {studyHold, traceHold} from "./hold-solve.js";
import {withoutHold} from "./hold.js";
import {locateBranches} from "../branches/probe.js";
import {computedReferences} from "../relations/geometry.js";
import {solvedSource} from "../relations/solve.js";
import {traceLocus, type TraceRequest} from "./locus.js";
import {variations} from "./variations.js";
import {measure} from "./measure.js";
import {connectConstant, functionConstants} from "./constants.js";
import {canChooseDrive, choice, driveCaption, keyOf, pointMotions, type Drive, type Motion} from "./inputs.js";
import {unit} from "./local.js";
import {readSource, type Source} from "../source.js";
import {setFrame} from "../edit.js";
import type {Frame, MathDiagramMark, Vec} from "../types.js";

/** Local sensitivity is not the same as a dependency. Sliding F along
 * y=2 cannot move its projection on the vertical axis. Similarly changing
 * the length of a direction vector does not rotate the associated line.
 * Test the actual selected point on demand, off the UI thread. */
export function effectiveDrives(s: Source, m: MathDiagramMark, motion: Motion): Motion {
  const {id} = motion;
  const first = motion.drives[0];
  if (first?.held) {
    const plain = effectiveDrives(s, m, withoutHold(motion));
    return {...plain, drives: [studyHold(s, m.width, id, first), ...plain.drives], fixed: false};
  }
  if (!canChooseDrive(motion) || motion.fixed) return motion;
  const inputs = [...new Map(motion.drives.flatMap((g) => g.inputs).map((q) => [keyOf(q), q])).values()];
  if (inputs.length > 20) return motion;
  const at = measure(s, m.width, [id], inputs);
  const v = inputs.map((q) => q.value);
  const p = at(v);
  if (!p) return motion;
  const directions = new Map<string, Vec>();
  const inert = new Set<string>();
  for (const [i, q] of inputs.entries()) {
    let valid = 0,
      changed = false;
    for (const value of variations(q, q.value, 0.003)) {
      const trial = v.slice();
      trial[i] = value;
      const next = at(trial);
      if (!next) continue;
      valid++;
      const x = next[0] - p[0],
        y = next[1] - p[1];
      if (Math.hypot(x, y) < Math.max(0.00001, m.width * 1e-7)) continue;
      directions.set(keyOf(q), unit(x, y)!);
      changed = true;
      break;
    }
    // A failed construction says nothing about whether the point is
    // movable. Do not lock it if neither side could be evaluated.
    if (valid && !changed) inert.add(keyOf(q));
  }
  const drives: Drive[] = [];
  const used = new Set<string>();
  const preferred = motion.primary ? motion.drives[0] : undefined;
  const selected = preferred?.inputs
    .filter((v) => !inert.has(keyOf(v)))
    .map(keyOf)
    .sort()
    .join(",");
  for (const d of [...motion.drives].reverse()) {
    const active = d.inputs.filter((v) => !inert.has(keyOf(v)));
    // Respect an explicit choice even when a support has rotated and
    // its selected component no longer moves this point. The user can
    // switch inputs, but a drag must never edit the unselected supports.
    if (d.saved && !active.length) {
      drives.unshift({...d, inactive: true, axis: null});
      continue;
    }
    const identity = active.map(keyOf).sort().join(",");
    if (!active.length || used.has(identity) || (identity === selected && d !== preferred)) continue;
    used.add(identity);
    const vectors = active.map((q) => directions.get(keyOf(q))).filter((v): v is Vec => !!v);
    const dir = vectors[0];
    // null is a measured two-dimensional motion. An undefined direction
    // may still use the geometric hint while the worker is running.
    const axis = !dir ? undefined : vectors.every((q) => Math.abs(dir.x * q.y - dir.y * q.x) < 0.025) ? dir : null;
    const candidate = {...d, axis, inputs: active};
    drives.unshift({...candidate, caption: driveCaption(candidate)});
  }
  return {...motion, drives, fixed: !drives.length};
}

export type StudyRequest = TraceRequest & {inspectConstants?: boolean};

export function studyPoint(
  m: MathDiagramMark,
  id: string,
  frame: Frame,
  trace?: StudyRequest,
  alternatives = false,
): Motion | undefined {
  const dsl = solvedSource(m.dsl);
  const src = readSource(dsl);
  const s = src.frame ? src : readSource(setFrame(dsl, frame));
  const raw = pointMotions(s, computedReferences(s)).get(id);
  if (!raw) return;
  const motion = effectiveDrives(s, m, raw);
  if (alternatives) {
    const branches = locateBranches(s, id);
    if (branches) motion.branches = branches;
  }
  if (!motion.fixed) {
    // A single measured degree of freedom may describe a curved locus.
    // Keep native rings, tracks and analytic local grips when available.
    const d = choice(motion, trace?.drive);
    const row = s.byId.get(id)!;
    const bounded = !!d?.inputs[0]?.step;
    const native =
      motion.local ||
      (d?.inputs[0]?.relation && d.inputs[0].owner === id && "radius" in d.inputs[0].relation.track) ||
      (!bounded && (row.kind === "PointOnPath" || row.kind === "ClosestPointOnPath"));
    if (trace && d?.axis && d.held) d.trajectory = traceHold(s, m, id, d, trace.zoom);
    if (trace && d?.axis && !d.held && d.inputs.length === 1 && !d.tracks?.length && (!native || d.support)) {
      const run = measure(s, m.width, [id], d.inputs);
      d.locus = traceLocus(d.inputs[0], trace.zoom, (v) => {
        const at = run([v]);
        return at && {x: at[0], y: at[1]};
      });
    }
    // A path slider or a previously bound term does not exhaust the
    // formula. Only the explicit menu should inspect other terms. Never
    // change the default drive or run extra solves on a hover or drag.
    if (!trace?.inspectConstants) return motion;
  }

  // An intersection of two literal functions has no inputs yet. Probe each
  // candidate in a private copy. A coefficient that only changes the other
  // branch or cancels out must not be offered for this point.
  const candidates = functionConstants(s, id);
  if (!candidates.length) return motion;
  const at = measure(s, m.width, [id], [])([]);
  if (!at) return {...motion, constants: []};
  let prospective: Drive | undefined;
  const constants = candidates.filter((item) => {
    const next = readSource(connectConstant(s.lines.join("\n"), item));
    const input = pointMotions(next)
      .get(id)
      ?.drives.flatMap((d) => d.inputs)
      .find((q) => q.owner === "@" && q.field === item.variable);
    if (!input) return false;
    const probe = measure(next, m.width, [id], [input]);
    const initial = probe([input.value]);
    if (!initial || Math.hypot(initial[0] - at[0], initial[1] - at[1]) > 0.001) return false;
    return [...variations(input, input.value, 0.003)].some((value) => {
      const p = probe([value]);
      if (!p || Math.hypot(p[0] - at[0], p[1] - at[1]) <= Math.max(0.00001, m.width * 1e-7)) return false;
      const axis = unit(p[0] - at[0], p[1] - at[1]);
      prospective = {name: "변수 " + item.variable, inputs: [input], axis};
      return true;
    });
  });
  // Sampling uses a private source. Hover, selection and a cancelled
  // gesture must never turn a formula literal into a document edit.
  if (!motion.fixed || constants.length !== 1 || !prospective) return {...motion, constants};
  if (trace) {
    const next = readSource(connectConstant(s.lines.join("\n"), constants[0]));
    const run = measure(next, m.width, [id], prospective.inputs);
    prospective.locus = traceLocus(prospective.inputs[0], trace.zoom, (value) => {
      const pt = run([value]);
      return pt && {x: pt[0], y: pt[1]};
    });
  }
  return {...motion, constants, prospective};
}
