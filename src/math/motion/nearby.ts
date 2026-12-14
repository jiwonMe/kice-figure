import {heldPoints} from "./hold.js";
import {measure} from "./measure.js";
import {checkSuneungDsl} from "#kicedraw-engine";
import {computedReferences} from "../relations/geometry.js";
import {solvedSource} from "../relations/solve.js";
import {parameter} from "../relations/locus.js";
import {setFrame} from "../edit.js";
import {inputsOf} from "../parameters.js";
import {readSource, engineInput, type Source} from "../source.js";
import {inputWriter, keyOf, pointMotions, snapSliders, type Input} from "./inputs.js";

export type PointAttempt = {ids: string[]; proposed: string};

/** A released point may have dependent intersections or fills outside the
 * domain of its movement. Only retrace the independent numeric controls
 * the gesture actually changed. Never rewrite an expression or an index. */
function transition(s: Source, target: Source, ids: string[]) {
  const motions = pointMotions(s, computedReferences(s));
  const values = inputsOf(target);
  const items = new Map<string, Input>();
  for (const id of ids) {
    const motion = motions.get(id);
    if (!motion) return;
    for (const d of motion.drives)
      for (const v of d.inputs) {
        const input = {...v, peer: undefined};
        items.set(keyOf(input), input);
        if (v.peer) {
          const q = s.byId.get(v.peer)!;
          const endpoint = {...input, owner: v.peer, value: +q.positional[v.field === "x" ? 0 : 1]};
          items.set(keyOf(endpoint), endpoint);
        }
      }
    // A local division grip retains the sum, so both terms change.
    if (motion.local === "division") {
      const f = s.byId.get(id)!.fields;
      for (const field of ["m", "n"]) items.set(id + "." + field, {owner: id, field, value: +f[field]});
    }
  }
  const changes: Input[] = [],
    delta: number[] = [];
  for (const v of items.values()) {
    const q = target.byId.get(v.owner);
    const next =
      v.owner === "@"
        ? values.get(v.field)?.value
        : q?.kind === "FreePoint"
          ? v.relation
            ? parameter(v.relation.track, {x: +q.positional[0], y: +q.positional[1]})
            : +q.positional[v.field === "x" ? 0 : 1]
          : q && +q.fields[v.field];
    if (next === undefined || !Number.isFinite(next) || v.value === next) continue;
    const diff = next - v.value;
    changes.push(v);
    delta.push(
      v.circular ? diff - Math.round(diff) : v.field === "bearing" ? diff - 360 * Math.round(diff / 360) : diff,
    );
  }
  if (!changes.length) return;
  const write = inputWriter(s, changes);
  return (ratio: number) =>
    write(
      snapSliders(
        changes,
        changes.map((v, i) => Number((v.value + ratio * delta[i]).toPrecision(12))),
      ),
    );
}

/** A bounded, local search only on release after an invalid edit.
 * Validate the entire sheet, including fills and downstream constraints.
 * No network requests, no new undo entries until the user accepts. */
export function nearbyPointEdit(original: string, attempt: PointAttempt): string | undefined {
  const target = readSource(attempt.proposed);
  const before = readSource(original);
  const src = !before.frame && target.frame ? readSource(setFrame(original, target.frame)) : before;
  const candidate = transition(src, target, attempt.ids);
  if (!candidate) return;
  const held = attempt.ids.length === 1 ? heldPoints(src, attempt.ids[0]) : undefined;
  const prior = held && held.every((id) => src.byId.has(id)) ? measure(src, 512, held, [])([]) : undefined;
  const printable = (ratio: number) => {
    try {
      const dsl = solvedSource(candidate(ratio));
      const source = readSource(dsl);
      if (held && prior) {
        // Interpolating a valid tangent edit in parameter space may
        // shift its other contact point. Reject such fallback proposals.
        const next = measure(source, 512, held, [])([]);
        if (!next || next.some((x, i) => Math.abs(x - prior[i]) > 1e-6)) return;
      }
      const input = engineInput(source, "mathjax");
      const report = checkSuneungDsl(input.dsl, {
        printPreset: "suneung",
        outputWidthMm: src.mm,
        includeBackground: false,
        hatchAsLines: true,
      });
      if (report.ok) return dsl;
    } catch {
      // The attempted construction may not have real roots.
    }
  };
  // Near an asymptote a small pointer movement can imply a very large
  // input change. Refine relative to the valid part of the interval.
  let lo = 0,
    hi = 1,
    best: string | undefined;
  for (let i = 0; i < 18 && hi - lo > lo / 128; i++) {
    const t = (lo + hi) / 2;
    const dsl = printable(t);
    if (dsl) {
      best = dsl;
      lo = t;
    } else hi = t;
  }
  // Back off slightly from a tangency so both roots stay pickable.
  if (best) {
    const backed = printable(lo * 0.995);
    const start = src.lines.join("\n");
    if (backed && backed !== start) return backed;
    if (best !== start) return best;
  }
}
