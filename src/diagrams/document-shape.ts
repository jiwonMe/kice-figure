/** A document's bounding box includes the full wave. The two quadratic
 * lobes have matching tangents and known extrema, so hit tests and
 * connectors follow the exact same outline even after resizing. */
export function documentShape(x: number, y: number, width: number, height: number, depth = 0.145) {
  const left = x - width / 2,
    right = x + width / 2,
    top = y - height / 2;
  const amplitude = height * Math.max(0, Math.min(0.4, depth)),
    base = y + height / 2 - amplitude;
  const d =
    "M" +
    [left, top] +
    "V" +
    base +
    "Q" +
    [x - width / 4, base + amplitude * 2, x, base] +
    "T" +
    [right, base] +
    "V" +
    top +
    "Z";
  function bottom(u: number) {
    const t = Math.min(1, Math.abs(((u - x) * 2) / width));
    return base - Math.sign(u - x) * amplitude * 4 * t * (1 - t);
  }
  return {d, bottom, base, amplitude, crest: {x: x + width / 4, y: base - amplitude}};
}
