import {exportSvgFromString} from "#kicedraw-engine";
import {readSource, engineInput, pathKinds, type Source} from "../source.js";
import {setFrame, parentsOf} from "../edit.js";
import type {Frame, MathDiagramMark, Vec} from "../types.js";
import {vectors} from "../vectors.js";
import {inputWriter, keyOf, pointMotions, type Input} from "./inputs.js";
import {closestMotion} from "./least-squares.js";

export type MotionRequest = {ids: string[]; delta: Vec; frame: Frame; drive?: string};
export type Response = {dsl: string; detail: string; error: number; distance: number};

/** Inspect only construction geometry. The evaluator is the same public
 * ClassGeo exporter as for the final drawing. There are no printed labels,
 * fill seeds or remote formula requests during numerical trials. */
export function measure(s: Source, width: number, ids: string[], inputs: Input[], full = false) {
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
      const text = engineInput(source, "mathjax").dsl;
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

export function solveMotion(m: MathDiagramMark, request: MotionRequest): Response {
  const {ids, delta, frame, drive} = request;
  const original = readSource(m.dsl);
  const s = original.frame ? original : readSource(setFrame(m.dsl, frame));
  const map = pointMotions(s);
  const list = ids.flatMap((id) => {
    const motion = map.get(id);
    const group = motion?.drives.find((d) => d.name === drive) ?? motion?.drives[0];
    return group ? [{id, group}] : [];
  });
  const inputs = [...new Map(list.flatMap((q) => q.group.inputs).map((v) => [keyOf(v), v])).values()];
  if (!inputs.length) throw Error("이 점에는 조절할 수 있는 입력값이 없습니다.");
  if (inputs.length > 24) throw Error("연동되는 값이 많습니다. 움직일 점을 나누어 선택하세요.");
  let probe = measure(
    s,
    m.width,
    list.map((q) => q.id),
    inputs,
  );
  const initial = inputs.map((v) => v.value);
  const at = probe(initial);
  if (!at)
    probe = measure(
      s,
      m.width,
      list.map((q) => q.id),
      inputs,
      true,
    );
  const result = closestMotion(
    inputs,
    list.flatMap(() => [delta.x, delta.y]),
    (values) => (at && values.every((v, i) => initial[i] === v) ? at : probe(values)),
  );
  const {values, error, distance} = result;
  const detail = inputs.flatMap((q, i) => {
    if (q.value === values[i]) return [];
    const key = q.owner === "@" ? (q.title ?? q.field) : q.owner + "." + q.field;
    return [key + " " + Number(values[i].toFixed(4))];
  });
  const dsl = distance < 0.001 ? m.dsl : inputWriter(s, inputs)(values);
  return {
    dsl,
    distance,
    error,
    detail: detail.slice(0, 3).join(" · ") + (detail.length > 3 ? " +" + (detail.length - 3) : ""),
  };
}
