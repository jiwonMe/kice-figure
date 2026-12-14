import {readSource, setDirective, type Source} from "../source.js";
import {hasRelations, numericPoints, relations} from "./spec.js";
import {probePoints} from "../motion/probe.js";
import type {Input} from "../motion/inputs.js";
import type {Positions} from "./locus.js";

/** Only computed anchors need a geometric probe. */
export function computedReferences(s: Source) {
  if (!hasRelations(s)) return;
  const basic = numericPoints(s);
  const missing = [
    ...new Set(
      relations(s)
        .flatMap((r) => r.ids)
        .filter((id) => !basic.has(id)),
    ),
  ];
  if (missing.length) return observe(s, missing)([]);
}

/** Re-evaluate constructed references without labels, the current viewport,
 * or the equations being solved. A square frame in world units makes the
 * inverse transform independent of the print size. */
export function observe(s: Source, ids: string[], inputs: Input[] = []) {
  const work = s.lines.slice();
  for (const row of s.rows) if (row.section === "constraints") work[row.index] = "";
  const head = work.findIndex((q) => q.trim() === "---constraints---");
  if (head >= 0) work[head] = "";
  const radius = Math.max(12, s.frame?.width ?? 0, s.frame?.height ?? 0);
  const span = radius * 2;
  const study = readSource(
    setDirective(work.join("\n"), "frame", "x=" + -radius + ", y=" + -radius + ", width=" + span + ", height=" + span),
  );
  const run = probePoints(study, span, ids, inputs);
  return (values: number[]) => {
    const xy = run(values);
    if (!xy) return;
    const result: Positions = new Map();
    ids.forEach((id, i) => result.set(id, {x: xy[2 * i] - radius, y: radius - xy[2 * i + 1]}));
    return result;
  };
}
