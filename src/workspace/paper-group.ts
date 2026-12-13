import type {FigureSpec} from "../types.js";
import type {ExamPaperMark} from "../diagrams/exam-paper-types.js";
import {makeExamPaper, paperBinding} from "../diagrams/exam-paper-edit.js";
import {node} from "./figure-path.js";
import {sameParent, hiddenLayer, editLayers} from "./layer-selection.js";
import {unionBounds, type LayerBounds} from "./layer-geometry.js";
import {parentOrigin} from "./layer-resize.js";

// Bounds are in page space, while grouping retains the siblings' own origin.
export function paperAround(doc: FigureSpec, ids: string[], hidden: Set<string>, bounds: LayerBounds) {
  if (
    !sameParent(ids) ||
    ids.some(
      (id) =>
        hiddenLayer(id, hidden) || !bounds.has(id) || node(doc, id)?.type === "examPaper" || node(doc, id)?.locked,
    )
  )
    return;
  const origin = parentOrigin(doc, ids[0]);
  if (!origin) return;
  const box = unionBounds(ids.map((id) => bounds.get(id)!));
  const page = doc.page;
  const unit = page ? Math.min(page.width / 660, page.height / 353) : 1;
  const roomX = page ? page.width - box.x - box.w : Infinity;
  const roomY = page ? page.height - box.y - box.h : Infinity;
  // Keep the clip above the selected artwork. If the plate touches the edge
  // of the page, use a single flat sheet instead of cutting off the binding.
  const clip = box.y > 56 * unit && roomX > 12 * unit && roomY > 12 * unit;
  const front = paperBinding(makeExamPaper(0, 0, unit), clip ? "clip" : "plain");
  const stack = (front.offset ?? 0) * ((front.pages ?? 1) - 1);
  const space = (room: number, pad: number) => Math.max(0, Math.min(pad * unit, room - 1.25 * unit));
  const left = space(box.x, 15),
    top = space(box.y, clip ? 46 : 15);
  const right = space(roomX - stack, 15),
    bottom = space(roomY - stack, 15);
  const width = Math.max(1, box.w + left + right),
    height = Math.max(1, box.h + top + bottom);
  const paper: ExamPaperMark = {...front, x: box.x - left - origin.x, y: box.y - top - origin.y, width, height};
  return () => editLayers(doc, ids, hidden, "group", 0, paper);
}

/** A standalone background always goes beneath existing art, including
 * hidden groups. Preserve hidden descendants by shifting only the root. */
export function insertPaper(doc: FigureSpec, paper: ExamPaperMark, hidden: Set<string>) {
  const next: FigureSpec = {...doc, marks: [paper, ...(doc.marks ?? [])]};
  const updated = new Set([...hidden].map((id) => id.replace(/^\d+/, (key) => String(Number(key) + 1))));
  return {doc: next, hidden: updated};
}
