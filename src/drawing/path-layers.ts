import {child, node, parent} from "../workspace/figure-path.js";
import {editLayers, hiddenLayer, sameParent} from "../workspace/layer-selection.js";
import type {FigureSpec} from "../types.js";
import type {ContourDrawingMark} from "./contour-types.js";
import {transformContour} from "./contour-edit.js";
import {joinStrokes} from "./path-edit.js";

/** Independent pen strokes are separate layers. Joining retains the first layer's paint order,
 * coordinates and stroke style, and never discards unrelated contours or annotation layers. */
export function joinablePaths(doc: FigureSpec, ids: string[], hidden: Set<string>) {
  if (ids.length !== 2 || !sameParent(ids) || ids.some((k) => hiddenLayer(k, hidden))) return;
  const [a, b] = ids.map((id) => node(doc, id) as ContourDrawingMark);
  if (![a, b].every((m) => m?.type === "contourDrawing" && m.shapes.length === 1 && !m.shapes[0].closed)) return;
  if (b.annotations?.length || (a.shapes[0].label && b.shapes[0].label)) return;
  const second = transformContour(b.shapes[0], {x: 0, y: 0}, 1, 1, 0, b.x - a.x, b.y - a.y);
  const path = joinStrokes(a.shapes[0], second);
  if (!path) return;
  return () => {
    const next = editLayers(doc, [ids[1]], hidden, "delete")!;
    const [i, j] = ids.map((k) => Number(k.split(".").at(-1)));
    const id = child(parent(ids[0]), i - Number(j < i));
    node(next.doc, id).shapes = [path];
    return {...next, id, key: "shapes:" + path.id};
  };
}
