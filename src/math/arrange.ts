import {directions, readSource, setFields, quote, unquote} from "./source.js";
import {renderMathSync, type MathResult} from "./render.js";
import type {MathDiagramMark} from "./types.js";

/** Work against the measured formula bounds at the selected print width.
 * Leave the mathematical construction, ink and label size unchanged. */
export function arrangeLabels(m: MathDiagramMark, initial: MathResult, only?: string[]) {
  let current = m.dsl,
    best = initial;
  const pending = new Set(
    initial.scene.warnings.filter((q) => q.code === "SNG-W01" && q.objectId).map((q) => q.objectId!),
  );
  // A collision between two labels may be reported on the stationary
  // one. For a scoped repair, also try the requested side of that pair.
  if (only?.length && pending.size) {
    const source = readSource(current);
    for (const id of only) {
      const note = source.notes.get(id);
      if (note && !note.fields.labelOffset) pending.add(note.id);
    }
  }
  let budget = 96;
  for (const id of pending) {
    const s = readSource(current);
    const note = s.byId.get(id);
    if (!note || note.kind !== "Annotation" || !note.fields.label) continue;
    if (only && !only.includes(note.positional[0])) continue;
    const pos = unquote(note.fields.labelPosition);
    const n = Math.max(
      0,
      directions.findIndex((d) => d === pos),
    );
    const order = [0, -1, 1, -2, 2, -3, 3, 4].map((k) => directions[(n + k + 8) % 8]);
    const start = Number(note.fields.labelDistance ?? 9);
    const before = current;
    tryPosition: for (const distance of [start, Math.max(start + 6, 14), Math.max(start + 12, 22), 32]) {
      for (const d of order) {
        if (d === pos && distance === start) continue;
        if (budget-- <= 0) break tryPosition;
        const proposal = setFields(before, id, {labelPosition: quote(d), labelDistance: distance});
        let next: MathResult;
        try {
          next = renderMathSync({...m, dsl: proposal}, !!initial.scene.fallback);
        } catch {
          continue;
        }
        if (next.scene.warnings.length < best.scene.warnings.length) {
          current = proposal;
          best = next;
          if (!next.scene.warnings.some((q) => q.objectId === id)) break tryPosition;
        }
      }
    }
    if (budget <= 0 || !best.scene.warnings.length) break;
  }
  return {dsl: current, result: best};
}
