import type {Source} from "../source.js";
import {resolveRelations} from "../relations/solve.js";
import {hasRelations} from "../relations/spec.js";
import type {Input} from "./inputs.js";
import {probePoints} from "./probe.js";

/** Measure the same solved geometry the user will see after a drag. */
export function measure(s: Source, width: number, ids: string[], inputs: Input[], full = false) {
  return probePoints(s, width, ids, inputs, full, hasRelations(s) ? resolveRelations : undefined);
}
