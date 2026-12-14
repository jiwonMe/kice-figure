import {axesInfo, editAxisLabel} from "./axes.js";
import {coordinates} from "./coordinates.js";
import {readSource} from "./source.js";
import type {MathInspection, MathScene, Frame, Vec} from "./types.js";

type Print = {dsl: string; scene: MathScene; labels: Frame[]; inspection: MathInspection};
type Segment = [Vec, Vec];
function segments(ins: MathInspection) {
  const out: Segment[] = [];
  for (const d of Object.values(ins.paths))
    for (const part of d.split(/[Mm]/)) {
      // Only polylines, which are the exported Function paths. An arc or a
      // Bézier command contains control points and cannot be read as chords.
      if (/[AaCcQqSsTtHhVvh]/.test(part)) continue;
      const values = part.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number) ?? [];
      for (let i = 2; i + 1 < values.length; i += 2) {
        out.push([
          {x: values[i - 2], y: values[i - 1]},
          {x: values[i], y: values[i + 1]},
        ]);
      }
    }
  return out;
}
function distanceTo(p: Vec, [a, b]: Segment) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
}
/** Only reposition a native O that intersects construction ink. Preserve
 * authored, independent text, and do not add a label when O is hidden. */
export function clearOrigin(print: Print) {
  const {dsl, scene, labels, inspection} = print;
  const s = readSource(dsl);
  const caption = axesInfo(s, labels)?.labels.find((v) => v.key === "originLabel");
  if (!caption || caption.value !== "O" || !inspection.frame) return;
  const b = caption.box,
    p = {x: b.x + b.width / 2, y: b.y + b.height / 2},
    o = coordinates(inspection.frame, scene).canvas({x: 0, y: 0});
  const lines = segments(inspection);
  function clearance(center: Vec) {
    let best = Math.min(center.x, center.y, scene.width - center.x, scene.height - center.y);
    for (const edge of lines) best = Math.min(best, distanceTo(center, edge));
    for (const box of labels) {
      if (box === b) continue;
      best = Math.min(
        best,
        Math.hypot(
          Math.max(0, Math.abs(center.x - box.x - box.width / 2) - box.width / 2),
          Math.max(0, Math.abs(center.y - box.y - box.height / 2) - box.height / 2),
        ),
      );
    }
    return best;
  }
  const initial = clearance(p);
  if (initial > b.height * 0.47) return;
  let next = p,
    score = initial;
  for (const step of [0.82, 1.07, 1.31])
    for (const [x, y] of [
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      const center = {x: o.x + x * step * b.height, y: o.y + y * step * b.height};
      const space = Math.min(clearance(center), b.height * 0.7) - b.height * step * 0.1;
      if (space > score) {
        score = space;
        next = center;
      }
    }
  if (score <= initial + b.height * 0.12) return;
  return editAxisLabel(dsl, caption, inspection.frame, scene, caption.value, {x: next.x - p.x, y: next.y - p.y}).dsl;
}
