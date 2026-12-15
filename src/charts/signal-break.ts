import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {SignalAxis} from "./signal-types.js";

export const maxBreakWaves = 48;

/** A printed omission, like the short axis break, is a visual convention.
 * It never changes the scale or invents values inside the skipped interval. */
export function acrossBreak(
  axis: Pick<SignalAxis, "breakSize" | "breakWaves" | "breakSpan">,
  center: DiagramPoint,
  horizontal: boolean,
  rect: {x: number; y: number; width: number; height: number},
  fs: number,
) {
  const size = axis.breakSize ?? fs * 0.52;
  const waves = axis.breakWaves ?? 6;
  const span = axis.breakSpan ?? 100;
  if (!Number.isInteger(waves) || waves < 1 || waves > maxBreakWaves || !(size > 0) || !(span >= 5 && span <= 100))
    throw new RangeError("Invalid graph break size, length or wave count");
  const extent = horizontal ? rect.height : rect.width;
  const margin = size * 0.26;
  const length = (extent * span) / 100 + margin * 2;
  const at = (t: number, offset = 0) =>
    horizontal
      ? {x: center.x + offset, y: rect.y + rect.height + margin - length * t}
      : {x: rect.x - margin + length * t, y: center.y + offset};
  // Construct both boundaries and a single closed mask with exactly the same
  // control points. Crossing guides disappear only between the two waves.
  const n = 2 * waves,
    amplitude = size * 0.285,
    gap = size * 0.43;
  const xy = (i: number, offset: number) => {
    const p = at(i / n, offset);
    return p.x + "," + p.y;
  };
  function wave(offset: number, reverse = false) {
    const step = reverse ? -1 : 1;
    let path = xy(reverse ? n : 0, offset - amplitude);
    for (let j = 0; j < n; j++) {
      const i = reverse ? n - j : j;
      const a = offset + (j % 2 ? 1 : -1) * amplitude;
      const b = offset - (j % 2 ? 1 : -1) * amplitude;
      path += "C" + xy(i + step * 0.55, a) + " " + xy(i + step * 0.45, b) + " " + xy(i + step, b);
    }
    return path;
  }
  const upper = wave(-gap / 2),
    lower = wave(gap / 2, true);
  return {
    at,
    extent,
    size,
    span,
    waves,
    length,
    mask: "M" + upper + "L" + lower + "Z",
    edges: "M" + upper + "M" + lower,
  };
}
