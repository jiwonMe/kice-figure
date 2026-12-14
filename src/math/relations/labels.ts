import {directions, quote, readSource, setFields, unquote} from "../source.js";
import {inspectMath} from "../inspect.js";
import {relations} from "./spec.js";
import type {MathResult} from "../render.js";
import type {Frame, MathDiagramMark} from "../types.js";

/** The point can be in frame while the typeset glyph extends past it.
 * Only fit automatic endpoint labels, after solving at the print width.
 * Never replace an author's explicit drag offset or change the viewport. */
export function fitRelationLabels(
  mark: MathDiagramMark,
  original: MathResult,
  render: (m: MathDiagramMark, fallback: boolean) => MathResult,
): MathResult {
  if (!mark.dsl.includes("---constraints---")) return original;
  const {width, height} = original.scene;
  const clipped = (b: Frame) =>
    b.x < -0.1 || b.y < -0.1 || b.x + b.width > width + 0.1 || b.y + b.height > height + 0.1;
  let count = original.labels.filter(clipped).length;
  if (!count) return original;
  let result = original;
  let dsl = result.solvedDsl ?? mark.dsl;
  const s = readSource(dsl);
  if (!s.frame) return original;
  const labels = inspectMath({...mark, dsl}, result, false).labels;
  const targets = new Set(relations(s).map((r) => r.target));
  let budget = 20;
  for (const id of targets) {
    if (!count || !budget) break;
    if (!id || !labels[id] || !clipped(labels[id])) continue;
    const note = s.notes.get(id);
    if (
      !note?.fields.label ||
      !note.fields.labelPosition ||
      note.fields.labelDistance !== undefined ||
      note.fields.labelOffset !== undefined
    )
      continue;
    const start = directions.findIndex((d) => d === unquote(note.fields.labelPosition));
    if (start < 0) continue;
    for (const step of [1, -1, 2, -2, 3, -3, 4]) {
      if (!budget) break;
      budget--;
      const pos = directions[(start + step + 8) % 8];
      const next = setFields(dsl, note.id, {labelPosition: quote(pos)});
      let preview: MathResult;
      try {
        preview = render({...mark, dsl: next}, !!original.scene.fallback);
      } catch {
        continue;
      }
      const remaining = preview.labels.filter(clipped).length;
      if (
        remaining >= count ||
        preview.scene.renderer !== original.scene.renderer ||
        preview.labels.length !== original.labels.length
      )
        continue;
      if (
        preview.scene.warnings.some(
          (w) => !result.scene.warnings.some((q) => w.code === q.code && w.objectId === q.objectId),
        )
      )
        continue;
      count = remaining;
      dsl = preview.solvedDsl ?? next;
      result = {...preview, solvedDsl: dsl};
      break;
    }
  }
  return result;
}
