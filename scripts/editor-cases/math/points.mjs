import assert from "node:assert/strict";
export const position = async (el) => {
  const {x, y, width, height} = await el.boundingBox();
  return [x + width / 2, y + height / 2];
};
export const handles = (where) => (id) => where.locator('[data-mid="' + id + '"][data-part="point"]');
export const moved = async (el, start, dx, dy, eps = 1.6) => {
  const [x, y] = await position(el);
  assert(Math.abs(x - start[0] - dx) < eps && Math.abs(y - start[1] - dy) < eps, JSON.stringify({start, x, y, dx, dy}));
};
