const studio = (page) => page.locator(".map-studio");
const btn = (el, name) => el.getByRole("button", {name, exact: true});
const choose = (el, name) => btn(el, name).first().click();
const sheet = (st) => st.locator(".ms-sheet");
const center = async (q) => {
  const b = await q.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const frame = async (st) => {
  const b = await sheet(st).boundingBox();
  return (x, y) => [b.x + b.width * x, b.y + b.height * y];
};
const move = async (page, q, dx, dy, steps = 8) => {
  const [x, y] = await center(q);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, {steps});
  await page.mouse.up();
  await page.waitForTimeout(190);
};
async function begin(page, kind = "한국 지도") {
  await choose(page, kind);
  const st = studio(page);
  await sheet(st).waitFor();
  await page.waitForTimeout(300);
  return st;
}
async function apply(page, name = "지도 추가") {
  await choose(studio(page), name);
  await studio(page).waitFor({state: "hidden"});
  await page.waitForTimeout(360);
}
const pathPoint = (locator, f = 0.55) =>
  locator.evaluate((p, t) => {
    const q = p.getPointAtLength(t * p.getTotalLength()).matrixTransform(p.getScreenCTM());
    return [q.x, q.y];
  }, f);
export {studio, btn, choose, sheet, center, frame, move, begin, apply, pathPoint};
