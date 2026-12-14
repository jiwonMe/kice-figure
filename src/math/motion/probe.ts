import {exportSvgFromString} from "#kicedraw-engine";
import {readSource, engineInput, pathKinds, type Source} from "../source.js";
import {parentsOf} from "../edit.js";
import type {Vec} from "../types.js";
import {vectors} from "../vectors.js";
import {inputWriter, type Input} from "./inputs.js";

/** Inspect only construction geometry. The evaluator is the same public
 * ClassGeo exporter as for the final drawing. There are no printed labels,
 * fill seeds or remote formula requests during numerical trials. */
export function probePoints(
  s: Source,
  width: number,
  ids: string[],
  inputs: Input[],
  full = false,
  resolve?: (source: Source) => Source,
) {
  const work = s.lines.slice();
  const annotations = work.findIndex((q) => q.trim() === "---annotations---");
  if (annotations !== -1) work.splice(annotations);
  for (const [i, line] of work.entries()) {
    if (/^\s*@axes\s*:/.test(line)) work[i] = "";
  }
  // Downstream intersections and graphs are expensive to render. A solve
  // only needs its ancestors. Keep all constraints, including implicit
  // engine-generated points, if pruning is unsafe.
  const keep = new Set(ids);
  const prune = !full && !work.some((k) => k.trim() === "---constraints---");
  if (prune) {
    for (const id of keep) for (const key of parentsOf(s, s.byId.get(id)!)) keep.add(key);
    for (const q of s.rows) if (q.section === "objects" && !keep.has(q.id)) work[q.index] = "";
  }
  const tags = new Map<string, string>();
  const notes = ids.map((id, i) => {
    const color = 0x367400 + i;
    tags.set("#" + color.toString(16), id);
    let name = "_motion_" + i;
    while (s.byId.has(name)) name += "_";
    return name + ": Annotation(" + id + ", visible=true, pointSize=2, pointColor=" + color + ")";
  });
  if (!full)
    for (const q of s.rows)
      if (pathKinds.has(q.kind) && q.section === "objects" && work[q.index]) {
        let name = "_motion_path_" + q.index;
        while (s.byId.has(name)) name += "_";
        notes.push(name + ": Annotation(" + q.id + ", visible=false)");
      }
  const write = inputWriter({...s, lines: work}, inputs);
  const tail = "\n---annotations---\n" + notes.join("\n");
  return (values: number[]) => {
    try {
      const source = readSource(write(values) + tail);
      const text = engineInput(resolve ? resolve(source) : source, "mathjax").dsl;
      const image = exportSvgFromString(text, {
        outputWidthMm: s.mm,
        printPreset: "default",
        includeBackground: false,
        hatchAsLines: true,
      });
      const points: Record<string, Vec> = Object.create(null);
      vectors(image.svg, width, {
        key: (k) => tags.get(k.toLowerCase()),
        points,
        paths: Object.create(null),
        labelColors: [],
      });
      const coords = ids.flatMap((id) => [points[id]?.x, points[id]?.y]);
      if (coords.every(Number.isFinite)) return coords;
    } catch {
      // The current trial may be outside a real-valued construction.
    }
  };
}
