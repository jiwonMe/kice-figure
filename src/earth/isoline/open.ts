import type {FigureSpec} from "../../types.js";
import type {IsolineMapMark} from "./types.js";
import {applyGrid} from "./grid.js";

/** Keep reference files in survey coordinates. Expand exactly once on
 * import, so all generated geometry supports ordinary canvas editing. */
export function developField(m: IsolineMapMark) {
  return m.grid?.generate ? applyGrid(m, m.grid).next : m;
}
export function developSurveys(doc: FigureSpec): FigureSpec {
  type Marks = NonNullable<FigureSpec["marks"]>;
  function visit(marks: Marks): Marks {
    let changed: Marks | undefined;
    for (const [i, m] of marks.entries()) {
      if (m.type === "isolineMap" && m.grid?.generate) {
        changed ??= marks.slice();
        changed[i] = developField(m);
      } else if (m.type === "group" && m.marks) {
        const inner = visit(m.marks);
        if (inner !== m.marks) {
          changed ??= marks.slice();
          changed[i] = {...m, marks: inner};
        }
      }
    }
    return changed ?? marks;
  }
  if (!doc.marks) return doc;
  const marks = visit(doc.marks);
  return marks === doc.marks ? doc : {...doc, marks};
}
