import type {OrbitalBoxesMark} from "./spin-types.js";

export function spinLayout(m: OrbitalBoxesMark) {
  const {width: w, height: h} = m,
    fs = m.fontSize ?? w * 0.45,
    sw = m.strokeWidth ?? 1.15;
  const gap = m.gap ?? w * 0.48,
    spacing = m.spacing ?? w * 0.31;
  const high = Math.min(h * 0.97, m.spinHeight ?? h * 0.7),
    head = Math.min(high * 0.75, m.headSize ?? high * 0.29);
  const tip = m.headWidth ?? head * 0.82;
  let cursor = 0;
  const groups = m.groups.map((g, i) => {
    const start = cursor;
    if (i) cursor += g.gapBefore ?? gap;
    const left = cursor;
    const boxes = g.boxes.map((value, j) => {
      const x = cursor + w / 2;
      cursor += w;
      const n = value.length;
      const pitch = Math.min(spacing, w / Math.max(1, n));
      const spins = Array.from(value, (s, k) => {
        const u = x + (k - (n - 1) / 2) * pitch,
          v = ((s === "↑" ? -1 : 1) * high) / 2;
        return {i, j, k, s, x: u, y: 0, a: {x: u, y: -v}, b: {x: u, y: v}, tip: Math.min(tip, pitch * 0.86)};
      });
      return {x, y: 0, i, j, value, pitch, spins};
    });
    return {g, i, left, start, boxes, width: cursor - left, gap: left - start, mid: {x: (cursor + left) / 2, y: 0}};
  });
  const cells = groups.flatMap((g) => g.boxes);
  const hit = (x: number, y: number) =>
    Math.abs(y) <= h / 2 ? cells.find((t) => x >= t.x - w / 2 && x < t.x + w / 2) : undefined;
  return {
    fs,
    sw,
    w,
    h,
    high,
    head,
    tip,
    spacing,
    gap,
    groups,
    cells,
    hit,
    width: cursor,
    center: {x: cursor / 2, y: 0},
  };
}
