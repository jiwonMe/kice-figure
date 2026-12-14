import type {Frame, MathInspection} from "../types.js";
type Labels = MathInspection["labels"];
const overlaps = (a: Frame | undefined, b: Frame | undefined) =>
  a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Keep an intentional stack and all unaffected labels in place. */
export function newLabelCollision(before: Labels, after: Labels, id: string) {
  const label = after[id];
  return (
    !!label && Object.keys(after).some((k) => k !== id && overlaps(label, after[k]) && !overlaps(before[id], before[k]))
  );
}
