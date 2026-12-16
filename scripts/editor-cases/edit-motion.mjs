import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PNG} from "pngjs";
import {position} from "./math/points.mjs";

export const primitive = (type, props) => ({
  type,
  encode: {update: Object.fromEntries(Object.entries(props).map(([key, value]) => [key, {value}]))},
});
export const shape = primitive("rect", {
  x: 90, y: 70, width: 180, height: 104, stroke: "#313131", fill: "#d7e5f1", strokeWidth: 1.5, cornerRadius: 8,
});
export const second = primitive("rect", {
  x: 340, y: 70, width: 142, height: 124, stroke: "#222", fill: "#e6e7dd", strokeWidth: 2.5,
});
export async function selectPair(page, b) {
  await page.mouse.click(b.x + b.width * 0.275, b.y + b.height * 0.3);
  await page.keyboard.down("Shift");
  await page.mouse.click(b.x + b.width * 0.69, b.y + b.height * 0.3);
  await page.keyboard.up("Shift");
  await page.locator(".multi-inspector").waitFor();
}
export const dots = Array.from({length: 140}, (_, i) =>
  primitive("symbol", {x: 32 + 27 * (i % 20), y: 252 + 20 * Math.floor(i / 20), size: 56, shape: "circle", fill: "#666"}),
);
export const grid = Array.from({length: 1000}, (_, i) =>
  primitive("symbol", {x: 19 + 11 * (i % 50), y: 248 + 7 * Math.floor(i / 50), size: 20, shape: "circle", fill: "#555"}),
);
export const plate = () => JSON.parse(readFileSync("examples/illustrations/coast.figure.json", "utf8")).marks[0];
// Stress the full editing resolution without checking a large fixture into
// the repository. Produce a reproducible grayscale PNG under the URL limit.
export function motionImage(largeImage) {
  const source = plate();
  if (!largeImage) return source;
  const image = new PNG({width: 4096, height: 2730});
  let seed = 42;
  for (let y = 0, i = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const value = x % 137 && y % 137 ? seed >>> 24 : 0;
      image.data[i++] = value;
      image.data[i++] = value;
      image.data[i++] = value;
      image.data[i++] = 255;
    }
  }
  const png = PNG.sync.write(image, {colorType: 0, filterType: 0, deflateLevel: 1});
  return {...source, url: "data:image/png;base64," + png.toString("base64")};
}
export async function loadBoard(page, marks) {
  const file = {figureVersion: 1, page: {width: 600, height: 400}, marks};
  await page.getByLabel("JSON 파일 열기").setInputFiles({
    name: "motion.figure.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.locator('.drawing [data-layer="0"]').first().waitFor({state: "attached"});
  await page.evaluate(() => document.fonts.ready);
  return page.locator(".drawing > svg").boundingBox();
}
const first = '.drawing [data-layer="0"]';
async function begin(page, target) {
  // WebKit rounds trusted mouse events to CSS pixels. Use a common origin
  // when comparing a real pointerdown with a synthetic final sample.
  const [x, y] = (await position(target)).map(Math.round);
  await page.mouse.move(x, y);
  await page.mouse.down();
  return {x, y};
}
const width = (node) => node.evaluate((el) => el.getBoundingClientRect().width);
const connected = (node) => node.evaluate((el) => el.isConnected);
const trackImageURLs = page => page.evaluate(() => {
  const revoke = URL.revokeObjectURL;
  window.revokedPreviews = [];
  URL.revokeObjectURL = url => {
    window.revokedPreviews.push(url);
    revoke(url);
  };
});
const preservesBytes = (image, original) => image.evaluate(async (el, data) => {
  const url = el.href.baseVal;
  if (!url.startsWith("blob:")) return url === data;
  const source = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result === data);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(source);
  });
}, original);
// Some WebKit builds report the SVG viewport's origin for the bounding
// rectangle of a text node. Project the actual first glyph to screen space.
const textBounds = (label) => label.evaluate(el => {
  const matrix = el.getScreenCTM();
  const {x, y} = el.getStartPositionOfChar(0).matrixTransform(matrix);
  return {x, y, width: el.getComputedTextLength() * Math.hypot(matrix.a, matrix.b)};
});
// A child path may still have bounds when its parent group is display:none.
const hitState = (page, hidden) => page.waitForFunction(hidden => {
  const path = document.querySelector('.ms-sheet [data-region-id="156"]');
  return path && !!path.closest('g[display="none"]') === hidden;
}, hidden);
async function resized(page, element, start) {
  await page.waitForFunction(({element, start}) => Math.abs(element.getBoundingClientRect().width - start) > 4,
    {element, start});
  assert(await connected(element), "The original SVG node must remain mounted throughout the gesture");
}

export async function stampRegion(st, name) {
  await st.getByRole("button", {name: "기호 찍기", exact: true}).first().click();
  const place = name === "세계 지도" ? st.locator('[data-place="156"] button') : st.getByText("서울특별시", {exact: true});
  await place.first().click();
  await st.getByRole("button", {name: "기호 찍기 완료", exact: true}).first().click();
  await st.locator("[data-map-layer] text").filter({hasText: /^A$/}).first().waitFor();
}

export default {
  async editLayerWindow({page}) {
    const layers = grid.slice();
    layers[500] = {...layers[500], name: "needleHalf"};
    layers[999] = {...layers[999], name: "dragSource"};
    const board = await loadBoard(page, [shape, ...layers]);
    const tree = page.locator(".tree");
    const row = id => tree.locator('[data-layer-id="' + id + '"]');
    const scroll = async (bottom) => {
      await tree.evaluate((el, end) => { el.scrollTop = end ? el.scrollHeight : 0; }, bottom);
      await row(bottom ? 0 : 1000).waitFor();
      assert(await tree.locator(".layer").count() < 120);
    };
    await scroll(false);
    await row(1000).locator(".name").click();
    await row(1000).locator(".visibility").focus();
    await scroll(true);
    // Scrolling must not unmount the focused control or its tab neighbour.
    assert(await row(1000).locator(".visibility:focus").count());
    assert(await row(999).count());
    await row(0).locator(".name").click({modifiers: ["Shift"]});
    await page.locator(".multi-inspector").getByText("1001개 레이어 선택", {exact: true}).waitFor();

    // A search includes rows which have never been mounted. Clearing it
    // restores the selected row in the middle of the full list.
    await page.keyboard.press("Control+f");
    const search = page.locator(".left .search input");
    await search.fill("needleHalf");
    await row(501).locator(".name").click();
    assert.equal(await tree.locator(".layer").count(), 2);
    await search.press("Escape");
    await search.waitFor({state: "detached"});
    await row(501).locator(".name[aria-pressed=true]").waitFor();
    assert(await row(501).evaluate(el => {
      const a = el.getBoundingClientRect(), b = el.closest(".tree").getBoundingClientRect();
      return a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
    }));
    await page.mouse.click(board.x + board.width * 0.275, board.y + board.height * 0.3);
    await row(0).locator(".name[aria-pressed=true]").waitFor();
    await scroll(false);
    await row("").locator(".expander").click();
    assert.equal(await tree.locator(".layer").count(), 1);
    await row("").locator(".expander").click();
    await row(0).locator(".name[aria-pressed=true]").waitFor();

    // A native drag source needs to survive a scroll until dragend.
    await scroll(false);
    const source = await row(1000).locator(".name").elementHandle();
    const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
    await source.dispatchEvent("dragstart", {dataTransfer});
    await row(1000).locator(".name[aria-pressed=true]").waitFor();
    await scroll(true);
    assert(await connected(source));
    const dest = row(0);
    const {y, height} = await dest.boundingBox();
    await dest.dispatchEvent("dragover", {dataTransfer, clientY: y + height - 2});
    await tree.locator('[data-layer-id="0"][data-insert=below]').waitFor();
    await dest.dispatchEvent("drop", {dataTransfer});
    await source.dispatchEvent("dragend", {dataTransfer});
    await dest.getByText("dragSource", {exact: true}).waitFor();
    await page.keyboard.press("Control+z");
    await row(1000).getByText("dragSource", {exact: true}).waitFor();
  },

  async editRangeFrames({page, json}) {
    const board = await loadBoard(page, [shape, second, ...dots]);
    const z = board.width / 600;
    const at = (x, y) => [board.x + x * z, board.y + y * z];
    const stage = page.locator(".stage");
    const picks = page.locator('.layer.picked[data-layer-id]:not([data-layer-id=""])');
    const release = async (move, end) => {
      // The last move and release may arrive within a single display frame.
      await stage.evaluate((el, [move, end]) => {
        for (const [type, [clientX, clientY]] of [["pointermove", move], ["pointerup", end]]) {
          el.dispatchEvent(new PointerEvent(type, {
            pointerId: 1, pointerType: "mouse", isPrimary: true, clientX, clientY, ctrlKey: true,
            buttons: type === "pointermove" ? 1 : 0, bubbles: true,
          }));
        }
      }, [move, end]);
      await page.mouse.up();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.locator(".marquee, [data-copy-preview]").count(), 0);
    };
    await page.mouse.move(...at(32, 32));
    await page.mouse.down();
    await page.mouse.move(...at(570, 395), {steps: 4});
    await page.locator(".gizmo .marquee").waitFor();
    await release(at(180, 165), at(520, 220));
    await page.locator(".multi-inspector").waitFor();
    assert.equal(await picks.count(), 2);
    await page.keyboard.down("Shift");
    await page.mouse.move(...at(32, 32));
    await page.mouse.down();
    await release(at(520, 220), at(290, 205));
    await page.keyboard.up("Shift");
    assert.equal(await picks.count(), 1);
    assert.equal(await picks.getAttribute("data-layer-id"), "1");
    await page.keyboard.down("Alt");
    const [x, y] = at(415, 105).map(Math.round);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await release(at(485, 147), [x + 19 * z, y + 13 * z]);
    await page.keyboard.up("Alt");
    const marks = (await json()).marks;
    assert.equal(marks.length, dots.length + 3);
    assert(Math.abs(marks[2].encode.update.x.value - 359) < 0.2);
    assert(Math.abs(marks[2].encode.update.y.value - 83) < 0.2);
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal((await json()).marks.length, dots.length + 2);
  },
  async editSiblingGroups({page}) {
    const board = await loadBoard(page, [shape, second, dots[0]]);
    const layers = page.locator(".drawing [data-layer]");
    const positions = () => layers.evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().x));
    await selectPair(page, board);
    const initial = await positions();
    assert.equal(initial.length, 3);
    for (const all of [false, true]) {
      if (all) {
        await page.keyboard.press("ControlOrMeta+a");
        await page.locator(".layer.picked").nth(2).waitFor();
      }
      const x = board.x + board.width * 0.275, y = board.y + board.height * 0.3;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 50, y + 21, {steps: 4});
      await page.waitForFunction(({el, start}) => el.getBoundingClientRect().x > start + 30,
        {el: await layers.first().elementHandle(), start: initial[0]});
      const moved = await positions();
      const dx = moved[0] - initial[0];
      assert(Math.abs(moved[1] - initial[1] - dx) < 0.1);
      assert(Math.abs(moved[2] - initial[2] - (all ? dx : 0)) < 0.1);
      assert.equal(await layers.first().evaluate(el => !!el.parentElement.style.translate), all);
      await page.keyboard.press("Escape");
      await page.mouse.up();
      assert.deepEqual(await positions(), initial);
    }
    const {x, y} = await begin(page, page.locator('.gizmo [aria-label="선택 영역 오른쪽 아래 크기"]').first());
    await page.mouse.move(x + 33, y + 28, {steps: 4});
    await page.waitForFunction(() => document.querySelector('.drawing [data-layer="0"]').parentElement.hasAttribute("transform"));
    assert((await positions())[1] > initial[1] + 5);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.deepEqual(await positions(), initial);
  },
  async editPlacement({page, get}) {
    for (const photo of [false, true]) {
      const m = photo ? plate() : shape;
      const board = await loadBoard(page, photo ? [m] : [m, ...dots]);
      const z = board.width / 600;
      const ink = await page.locator(first + (photo ? " image" : " path")).first().elementHandle();
      const start = await ink.boundingBox();
      const position = async () => {
        assert(await connected(ink), "A rigid drop and its undo must retain the original ink");
        const b = await ink.boundingBox();
        return [(b.x - start.x) / z, (b.y - start.y) / z];
      };
      const check = async ([dx, dy]) => {
        const [x, y] = await position();
        assert(Math.abs(x - dx) < 0.1 && Math.abs(y - dy) < 0.1, JSON.stringify({x, y, dx, dy}));
      };
      const moves = [[27, 16], [39, 10]].map(pair => pair.map(n => Math.round(n * z) / z));
      for (const [dx, dy] of moves) {
        const [a, b] = await position();
        const x = board.x + z * (photo ? 90 : 165), y = board.y + z * (photo ? 100 : 120);
        await page.mouse.move(Math.round(x + a * z), Math.round(y + b * z));
        await page.mouse.down();
        await page.keyboard.down("Control");
        await page.mouse.move(Math.round(x + dx * z), Math.round(y + dy * z), {steps: 4});
        await page.mouse.up();
        await page.keyboard.up("Control");
        await page.waitForFunction(() => !document.querySelector('.drawing [data-layer="0"]').style.translate);
        await check([dx, dy]);
      }
      await page.keyboard.press("ControlOrMeta+z");
      await check(moves[0]);
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await check(moves[1]);
      const current = await get();
      const origin = mark => photo ? [mark.x, mark.y] : [mark.encode.update.x.value, mark.encode.update.y.value];
      const [left, top] = origin(current), [x0, y0] = origin(m);
      assert(Math.abs(left - x0 - moves[1][0]) < 0.1 && Math.abs(top - y0 - moves[1][1]) < 0.1);
      if (photo) assert.equal(current.url, m.url);
      await page.locator(".output-bar .export").click();
      const ready = page.waitForEvent("download");
      await page.getByRole("menuitem", {name: /SVG · 보이는 레이어/}).click();
      const data = readFileSync(await (await ready).path(), "utf8");
      const [x, y] = await page.evaluate(({data, photo}) => {
        const svg = new DOMParser().parseFromString(data, "image/svg+xml").documentElement;
        svg.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;width:600px;height:400px";
        document.body.append(svg);
        try {
          const node = svg.querySelector(photo ? "image" : ".mark-rect path");
          const b = node.getBoundingClientRect();
          return [b.x, b.y];
        } finally {
          svg.remove();
        }
      }, {data, photo});
      assert(Math.abs(x - left) < 0.1 && Math.abs(y - top) < 0.1, JSON.stringify({photo, x, y, left, top}));
      if (!photo) {
        await page.reload();
        await page.locator(".insert-trigger").waitFor();
      }
    }
  },
  async editBatch({page, json}) {
    const board = await loadBoard(page, [shape, second, ...dots]);
    await selectPair(page, board);
    const grip = page.locator('.multi-inspector .numeric-field[data-property-name="선 굵기"] .num-handle');
    const paths = await page.locator('.drawing [data-layer="0"] path, .drawing [data-layer="1"] path').elementHandles();
    assert.equal(paths.length, 2);
    const sibling = await page.locator('.drawing [data-layer="130"]').elementHandle();
    const stroke = (el) => Number(el.getAttribute("stroke-width"));
    for (const cancel of [true, false]) {
      const {x, y} = await begin(page, grip);
      await page.mouse.move(x + 20, y, {steps: 4});
      await page.waitForFunction(el => el.getAttribute("stroke-width") === "2.5", paths[0]);
      assert.equal(await paths[1].evaluate(stroke), 3.5);
      assert(await connected(sibling));
      if (cancel) await page.keyboard.press("Escape");
      await page.mouse.up();
      if (cancel) await page.waitForFunction(el => el.getAttribute("stroke-width") === "1.5", paths[0]);
    }
    await page.waitForFunction(el => !el.isConnected, sibling);
    const widths = async () => (await json()).marks.slice(0, 2).map(m => m.encode.update.strokeWidth.value);
    assert.deepEqual(await widths(), [2.5, 3.5]);
    await page.keyboard.press("ControlOrMeta+z");
    assert.deepEqual(await widths(), [1.5, 2.5]);
  },
  async editNumber({page, get}) {
    const board = await loadBoard(page, [shape, ...dots]);
    const grip = page.locator('.right .numeric-field[data-property-name="너비"] .num-handle');
    const layer = await page.locator(first).elementHandle();
    const initial = await width(layer);
    const paper = await begin(page, grip);
    await page.mouse.move(paper.x + 40, paper.y, {steps: 4});
    await page.locator(".paper-handles > rect").waitFor();
    assert(await connected(layer));
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await page.locator(".paper-handles > rect").waitFor({state: "hidden"});
    await page.mouse.click(board.x + board.width * 0.275, board.y + board.height * 0.3);
    const {x, y} = await begin(page, grip);
    await page.mouse.move(x + 55, y, {steps: 4});
    await resized(page, layer, initial);
    // Some devices report the final coordinate only in pointerup.
    await grip.dispatchEvent("pointerup", {
      pointerId: 1, isPrimary: true, pointerType: "mouse", clientX: x + 80, clientY: y,
    });
    await page.mouse.up();
    await page.waitForFunction(el => !el.isConnected, layer);
    assert.equal((await get()).encode.update.width.value, 188);
    await page.keyboard.press("ControlOrMeta+z");
    assert.deepEqual((await get()).encode, shape.encode);
  },
  async editFrames({page, h, get}) {
    const board = await loadBoard(page, [shape, ...dots]);
    const z = board.width / 600;
    await page.mouse.click(board.x + 165 * z, board.y + 120 * z);
    const grip = h("오른쪽 아래 크기");
    const peer = await page.locator('.drawing [data-layer="140"] path').elementHandle();
    const rect = await page.locator(first + " path").first().elementHandle();
    const initial = await width(rect);
    // Cancellation must restore the exact same ink, including on focus loss.
    for (const cancel of ["pointercancel", "blur", "Escape"]) {
      const {x, y} = await begin(page, grip);
      await page.mouse.move(x + 32, y + 26, {steps: 4});
      await resized(page, rect, initial);
      if (cancel === "Escape") await page.keyboard.press("Escape");
      else if (cancel === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      else await page.locator(".stage").dispatchEvent("pointercancel", {pointerId: 1, isPrimary: true});
      await page.mouse.up();
      await page.waitForFunction(({rect, initial}) => rect.getBoundingClientRect().width === initial, {rect, initial});
      assert(await connected(peer));
    }
    // No frame between the move and up. The release position wins.
    const {x, y} = await begin(page, grip);
    await page.locator(".stage").evaluate((el, {x, y, z}) => {
      for (const [type, dx] of [["pointermove", 15], ["pointerup", 47]]) {
        el.dispatchEvent(new PointerEvent(type, {
          clientX: x + dx * z, clientY: y + 22 * z, pointerId: 1, isPrimary: true, pointerType: "mouse",
          bubbles: true, ctrlKey: true, buttons: type === "pointermove" ? 1 : 0,
        }));
      }
    }, {x, y, z});
    await page.mouse.up();
    await page.waitForFunction((el) => !el.isConnected, rect);
    assert(Math.abs((await get()).encode.update.width.value - 227) < 0.2);
    await page.keyboard.press("ControlOrMeta+z");
    assert.deepEqual((await get()).encode, shape.encode);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    assert(Math.abs((await get()).encode.update.width.value - 227) < 0.2);
  },
  async editBitmap({page, get, h}) {
    const source = plate();
    const board = await loadBoard(page, [source]);
    const grip = h("삽화 크기");
    if (!(await grip.count())) await page.mouse.click(board.x + board.width * 0.3, board.y + board.height * 0.3);
    const image = await page.locator(first + " image").elementHandle();
    const initial = await width(image);
    const labels = () => page.locator(first + " text").evaluateAll(els => els.map(el => el.getAttribute("font-size")));
    const sizes = await labels();
    const layout = () => page.locator(first).first().evaluate(el => ({
      leaders: [...el.querySelectorAll(".mark-path > path")].map(path => path.getAttribute("d")),
      anchors: [...el.querySelectorAll("text")].map(text => {
        const p = text.getStartPositionOfChar(0).matrixTransform(text.getScreenCTM());
        return [p.x, p.y];
      }),
    }));
    const original = await layout();
    let preview;
    for (const cancel of [true, false]) {
      const {x, y} = await begin(page, grip);
      await page.mouse.move(x - 43, y - 26);
      await resized(page, image, initial);
      const half = await width(image);
      await page.mouse.move(x - 85, y - 52);
      await resized(page, image, half);
      assert(await preservesBytes(image, source.url));
      assert.deepEqual(await labels(), sizes);
      preview = await layout();
      assert.notDeepEqual(preview.leaders, original.leaders);
      assert.notDeepEqual(preview.anchors, original.anchors);
      if (cancel) await page.keyboard.press("Escape");
      await page.mouse.up();
      if (cancel) {
        await page.waitForFunction(({image, initial}) => image.getBoundingClientRect().width === initial, {image, initial});
        assert.deepEqual(await layout(), original);
      }
    }
    await page.waitForFunction((el) => !el.isConnected, image);
    const committed = await layout();
    assert.deepEqual(committed.leaders, preview.leaders);
    assert.equal(committed.anchors.length, preview.anchors.length);
    committed.anchors.forEach(([x, y], i) => {
      const [px, py] = preview.anchors[i];
      assert(Math.hypot(x - px, y - py) < 0.1, "A resized caption shifted on release");
    });
    const after = await get();
    assert(after.width < source.width && after.url === source.url);
    await page.keyboard.press("ControlOrMeta+z");
    const before = await get();
    assert(before.width === source.width && before.url === source.url);
  },
  async editImageAppearance({page, h, imageCase}) {
    const {large = process.env.EDITOR_LARGE_IMAGE === "1", zoom = 1} = imageCase ?? {};
    const photo = motionImage(large);
    let board = await loadBoard(page, [{...photo, notes: []}]);
    if (zoom !== 1) {
      // Keep the resize grip on screen even when the paper extends past the viewport.
      await page.locator(".stage").evaluate((el, {board, zoom}) => {
        el.dispatchEvent(new WheelEvent("wheel", {
          clientX: board.x + board.width * 0.85, clientY: board.y + board.height * 0.85,
          deltaY: -Math.log(zoom) / 0.0015, bubbles: true, cancelable: true,
        }));
      }, {board, zoom});
      await page.waitForFunction(w =>
        Math.abs(document.querySelector(".drawing > svg").getBoundingClientRect().width - w) < 0.2, board.width * zoom);
      board = await page.locator(".drawing > svg").boundingBox();
    }
    const x = board.x + board.width * 0.3, y = board.y + board.height * 0.3;
    await page.mouse.click(x, y);
    const image = page.locator(first + " image");
    const box = await image.boundingBox();
    // A tap, an interrupted move and a successful drop must all retire
    // temporary transforms before the next zoom.
    const released = () => page.waitForFunction(() =>
      Array.from(document.querySelectorAll('.drawing [data-layer="0"], .gizmo > g'))
        .every(el => !el.style.willChange && !el.style.translate));
    await released();
    await page.mouse.down();
    await page.mouse.move(x + 16, y + 8, {steps: 3});
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await released();
    assert.deepEqual(await image.boundingBox(), box);
    await page.mouse.move(x, y);
    // The startup screen stops intercepting input before its fade is done.
    // Its translucent text must not be part of the reference pixels.
    await page.locator("#startup").waitFor({state: "detached"});
    // Follow an interior crop over an integer-pixel move. Checking the URL
    // alone would miss a low-resolution compositor surface or a blur filter.
    const crop = async (dx, dy) => {
      const clip = {x: Math.round(box.x) + 116 + dx, y: Math.round(box.y) + 90 + dy, width: 360, height: 236};
      return PNG.sync.read(await page.screenshot({clip})).data;
    };
    const before = await crop(0, 0);
    assert(before.some((v, i) => i % 4 === 0 && v < 100), "Image must contain dark ink");
    await page.mouse.down();
    await page.keyboard.down("Control");
    await page.mouse.move(x + 24, y + 10, {steps: 4});
    await page.waitForFunction(({image, left}) => Math.abs(image.getBoundingClientRect().left - left) < 0.1,
      {image: await image.elementHandle(), left: box.x + 24});
    const moving = await crop(24, 10);
    await page.mouse.up();
    await page.keyboard.up("Control");
    await released();
    const settled = await crop(24, 10);
    const errors = {};
    function compare(reference, preview, action) {
      assert.equal(reference.length, preview.length);
      let difference = 0;
      for (let i = 0; i < reference.length; i++) difference += Math.abs(reference[i] - preview[i]);
      // Allow subpixel antialiasing noise, not even a single gray level on average.
      const error = difference / preview.length;
      errors[action] = error;
      assert(error < 0.2, `Image lost detail while ${action} (mean channel error ${error.toFixed(4)} / 255)`);
    }
    compare(before, moving, "moving");
    compare(settled, moving, "dropping");
    const original = await image.elementHandle();
    const size = await begin(page, h("삽화 크기"));
    await page.mouse.move(size.x - 75, size.y - 50, {steps: 5});
    await resized(page, original, box.width);
    const resizing = await crop(24, 10);
    if (imageCase) {
      await original.evaluate(image => {
        window.addEventListener("pointerup", () => {
          const start = performance.now();
          function afterRedraw() {
            if (image.isConnected) requestAnimationFrame(afterRedraw);
            else window.committedMs = performance.now() - start;
          }
          requestAnimationFrame(afterRedraw);
        }, {capture: true, once: true});
      });
    }
    await page.mouse.up();
    await page.waitForFunction(el => !el.isConnected, original);
    compare(await crop(24, 10), resizing, "resizing");
    if (imageCase) {
      await page.waitForFunction(() => Number.isFinite(window.committedMs));
      const committedMs = await page.evaluate(() => Number(window.committedMs.toFixed(2)));
      console.log(JSON.stringify({imageCase, pixels: moving.length / 4, errors, committedMs}));
    }
  },
  async editSharedImages({page}) {
    await trackImageURLs(page);
    const source = {...plate(), width: 240, height: 160, notes: [], y: 100};
    delete source.name;
    await loadBoard(page, [{...source, x: 20}, {...source, x: 330}]);
    const images = page.locator(".drawing image");
    const urls = () => images.evaluateAll(els => els.map(el => el.href.baseVal));
    const count = n => page.waitForFunction(n => document.querySelectorAll(".drawing image").length === n, n);
    await count(2);
    const [url, other] = await urls();
    assert(url.startsWith("blob:") && url === other);
    const revoked = () => page.evaluate(id => window.revokedPreviews.filter(v => v === id).length, url);
    await images.first().dblclick({position: {x: 70, y: 65}});
    const ink = page.locator(".ink-board image");
    assert.equal(await ink.getAttribute("href"), url);
    await page.getByRole("button", {name: "삽화 닫기", exact: true}).first().click();
    await ink.waitFor({state: "hidden"});
    const remove = async n => {
      const b = await images.first().boundingBox();
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.keyboard.press("Delete");
      await count(n);
    };
    await remove(1);
    assert.deepEqual(await urls(), [url]);
    assert.equal(await revoked(), 0);
    assert(await preservesBytes(images.first(), source.url));
    await page.keyboard.press("ControlOrMeta+z");
    await count(2);
    assert.deepEqual(await urls(), [url, url]);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await count(1);
    assert.deepEqual(await urls(), [url]);
    await remove(0);
    await page.waitForFunction(id => window.revokedPreviews.includes(id), url);
    assert.equal(await revoked(), 1);
    await page.keyboard.press("ControlOrMeta+z");
    await count(1);
    assert.notEqual((await urls())[0], url);
    assert(await preservesBytes(images.first(), source.url));
  },
  async editImageSources({page, h}) {
    await trackImageURLs(page);
    const png = {...plate(), x: 20, y: 100, width: 240, height: 160, notes: []};
    const [cart, detail] = JSON.parse(readFileSync("examples/illustrations/cart.figure.json", "utf8")).marks;
    const jpeg = {...cart, x: 0, y: 0, width: 240, height: 160, notes: []};
    const group = {...primitive("group", {x: 330, y: 100, width: 240, height: 160}), marks: [jpeg]};
    const imageMark = primitive("image", {x: 220, y: 285, width: 160, height: 90, url: detail.url});
    const board = await loadBoard(page, [png, group, imageMark]);
    const pictures = page.locator(".drawing image");
    const urls = () => pictures.evaluateAll(images => images.map(image => image.href.baseVal));
    await pictures.nth(2).waitFor();
    const originals = await urls();
    assert(originals.every(url => url.startsWith("blob:")) && new Set(originals).size === 3);
    const image = await pictures.first().elementHandle();
    const initial = await width(image);
    await page.mouse.click(board.x + board.width / 5, board.y + board.height / 3);
    const {x, y} = await begin(page, h("삽화 크기"));
    await page.mouse.move(x - 32, y - 21);
    await resized(page, image, initial);
    await page.mouse.up();
    await page.waitForFunction(el => !el.isConnected, image);
    assert.deepEqual(await urls(), originals);
    // A committed redraw must resolve each internal reference to its own
    // original data, also inside a group and after revoking all URLs.
    await page.locator(".output-bar .export").click();
    const ready = page.waitForEvent("download");
    await page.getByRole("menuitem", {name: /SVG · 보이는 레이어/}).click();
    const svg = readFileSync(await (await ready).path(), "utf8");
    assert(svg.includes(png.url) && svg.includes(jpeg.url) && svg.includes(detail.url) && !svg.includes("blob:"));
    await page.keyboard.press("ControlOrMeta+a");
    await page.locator(".multi-inspector").waitFor();
    await page.keyboard.press("Delete");
    await page.waitForFunction(ids => ids.every(url => window.revokedPreviews.includes(url)), originals);
    await page.keyboard.press("ControlOrMeta+z");
    await pictures.nth(2).waitFor();
    assert((await urls()).every(url => url.startsWith("blob:") && !originals.includes(url)));
    assert(await preservesBytes(pictures.first(), png.url));
    assert(await preservesBytes(pictures.nth(1), jpeg.url));
    assert(await preservesBytes(pictures.nth(2), detail.url));
  },
  async editImagePixels({page, get}) {
    await trackImageURLs(page);
    await page.locator(".start-drawing").getByText("삽화·주석", {exact: true}).click();
    const file = page.getByLabel("삽화 파일", {exact: true});
    // High-entropy opaque pixels exceed the old JPEG conversion threshold.
    // Keep the fixture in the page to avoid serializing megabytes over CDP.
    const original = await file.evaluateHandle(async input => {
      const c = document.createElement("canvas");
      c.width = 1280;
      c.height = 1024;
      const ctx = c.getContext("2d");
      const pixels = ctx.createImageData(c.width, c.height);
      const words = new Uint32Array(pixels.data.buffer);
      let n = 123;
      for (let i = 0; i < words.length; i++) {
        n = (Math.imul(1664525, n) + 1013904223) >>> 0;
        words[i] = 0xff000000 | n >>> 8;
      }
      ctx.putImageData(pixels, 0, 0);
      const data = new DataTransfer();
      data.items.add(new File([await new Promise(resolve => c.toBlob(resolve))], "ink.png", {type: "image/png"}));
      input.files = data.files;
      input.dispatchEvent(new Event("change", {bubbles: true}));
      return words;
    });
    const node = page.locator(".ink-board image");
    await node.waitFor();
    const same = await node.evaluate(async (el, expected) => {
      const url = el.href.baseVal;
      if (!url.startsWith("blob:")) return false;
      const file = await (await fetch(url)).blob();
      if (file.size <= 3600000 || file.type !== "image/png") return false;
      const image = new Image();
      image.src = url;
      await image.decode();
      const c = document.createElement("canvas");
      c.width = image.width;
      c.height = image.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const actual = new Uint32Array(ctx.getImageData(0, 0, c.width, c.height).data.buffer);
      return actual.length === expected.length && actual.every((v, i) => v === expected[i]);
    }, original);
    assert(same, "Local illustration import must preserve every opaque pixel within the document limit");
    const image = await node.elementHandle();
    const initial = await width(image);
    await page.locator(".ink-board").evaluate(board => {
      const r = board.getBoundingClientRect();
      for (let i = 0; i < 8; i++) board.dispatchEvent(new WheelEvent("wheel", {
        clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, deltaY: -16, bubbles: true, cancelable: true,
      }));
    });
    await page.waitForFunction(({image, initial}) =>
      Math.abs(image.getBoundingClientRect().width - initial * Math.exp(128 * 0.0018)) < 0.2, {image, initial});
    assert(await connected(image));
    await page.getByRole("button", {name: "삽화 넣기", exact: true}).first().click();
    const live = page.locator(first + " image").first();
    const url = await live.evaluate(el => el.href.baseVal);
    assert(url.startsWith("blob:"));
    const mark = await get();
    assert(mark.url.length > 4800000 && mark.url.startsWith("data:image/png;base64,"));
    assert(await preservesBytes(live, mark.url), "The short-lived image reference must preserve every original byte");
    await page.locator(".output-bar .export").click();
    const ready = page.waitForEvent("download");
    await page.getByRole("menuitem", {name: /SVG · 보이는 레이어/}).click();
    const svg = readFileSync(await (await ready).path(), "utf8");
    assert(svg.includes(mark.url) && !svg.includes("blob:"), "The exported image must be self-contained");
    await page.keyboard.press("ControlOrMeta+z");
    await live.waitFor({state: "detached"});
    await page.waitForFunction(url => window.revokedPreviews.includes(url), url);
  },
  async editZoom({page}) {
    const board = await loadBoard(page, [shape, ...dots]);
    const node = await page.locator(first).elementHandle();
    await page.locator(".stage").evaluate((el, b) => {
      for (let i = 0; i < 10; i++) el.dispatchEvent(new WheelEvent("wheel", {
        clientX: b.x + b.width / 3, clientY: b.y + b.height / 2, deltaY: -12, bubbles: true, cancelable: true,
      }));
    }, board);
    await page.waitForFunction((width) =>
      Math.abs(document.querySelector(".drawing > svg").getBoundingClientRect().width - width * Math.exp(120 * 0.0015)) < 0.2,
      board.width);
    assert(await connected(node));
  },
  async editMathInk({page, get}) {
    await page.goto("http://figure.test/?math=mathCrossing");
    const p = page.locator('.mc-direct [data-mid="P"][data-part="point"]').first();
    await p.waitFor();
    const saved = await get();
    const {x, y} = await begin(page, p);
    await page.mouse.move(x + 38, y - 21, {steps: 6});
    await page.locator(first + " + [data-math-preview] path").first().waitFor({state: "attached"});
    assert.equal(await page.locator(".mc-direct .mc-surface > rect[fill=white]").count(), 0);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await page.locator("[data-math-preview]").waitFor({state: "detached"});
    assert.equal((await get()).dsl, saved.dsl);
    assert(await page.locator(first + " > g > g").first().isVisible());
  },
  editMapWorld: (ctx) => checkCamera(ctx, "세계 지도"),
  editMapKorea: (ctx) => checkCamera(ctx, "한국 지도"),
  async editPanChain({page}) {
    // Hold the first projection so all three drags exercise the pending
    // camera, including on machines that can finish the projection quickly.
    let unblock;
    const gate = new Promise(resolve => { unblock = resolve; });
    await page.context().route("**/*projection.worker*.js", async route => {
      await gate;
      await route.fallback();
    });
    await page.getByRole("button", {name: "세계 지도", exact: true}).first().click();
    const st = page.locator(".map-studio");
    const sheet = st.locator(".ms-sheet");
    await stampRegion(st, "세계 지도");
    const label = st.locator("[data-map-layer] text").filter({hasText: /^A$/}).first();
    const left = async () => (await textBounds(label)).x;
    const [x, y] = await position(sheet);
    const ink = await st.locator("[data-map-camera] path").first().elementHandle();
    const move = async (dx, cancel = false) => {
      await page.mouse.move(x, y);
      await page.mouse.down({button: "middle"});
      await page.mouse.move(x + dx, y, {steps: 4});
      if (cancel) await page.keyboard.press("Escape");
      await page.mouse.up({button: "middle"});
      assert(await connected(ink), "Consecutive pans must not force a synchronous projection");
    };
    let start;
    try {
      await sheet.evaluate((el, {x, y}) => {
        el.dispatchEvent(new WheelEvent("wheel", {clientX: x, clientY: y, deltaY: -55, bubbles: true, cancelable: true}));
      }, {x, y});
      await hitState(page, true);
      start = await left();
      await move(12);
      await move(19);
      await move(-47, true);
      assert(Math.abs(await left() - start - 31) < 0.6);
    } finally {
      unblock();
    }
    await hitState(page, false);
    assert(Math.abs(await left() - start - 31) < 1);
    for (const dx of [12, 0]) {
      await st.getByRole("button", {name: "지도 실행 취소", exact: true}).first().click();
      assert(Math.abs(await left() - start - dx) < 1);
    }
  },
  async editMapPick({page}) {
    await page.getByRole("button", {name: "세계 지도", exact: true}).first().click();
    const sheet = page.locator(".map-studio .ms-sheet");
    const region = sheet.locator('[data-region-id="156"]');
    await region.waitFor({state: "visible"});
    const hit = await region.elementHandle();
    await sheet.waitFor({state: "visible"});
    await sheet.hover({position: {x: 1, y: 1}});
    const {x, y} = await region.evaluate(el => {
      const r = el.getBoundingClientRect();
      for (let j = 0; j < 10; j++) {
        for (let i = 0; i < 12; i++) {
          const x = r.x + r.width * (0.5 + Math.cos(i * 0.53) * j * 0.04);
          const y = r.y + r.height * (0.5 + Math.sin(i * 0.53) * j * 0.04);
          if (document.elementFromPoint(x, y) === el) return {x, y};
        }
      }
      throw Error("China is not selectable");
    });
    await sheet.evaluate((el, {x, y}) => {
      el.dispatchEvent(new WheelEvent("wheel", {clientX: x, clientY: y, deltaY: -90, bubbles: true, cancelable: true}));
    }, {x, y});
    // Click the zoom anchor while the hit paths are being reprojected.
    await hitState(page, true);
    assert(await connected(hit), "Hide hit paths without discarding the SVG geometry");
    await page.mouse.click(x, y);
    await hitState(page, false);
    assert.equal(await region.getAttribute("data-active"), "true");
  },
  async editRegionLabel({page}) {
    for (const name of ["세계 지도", "한국 지도"]) {
      await page.getByRole("button", {name, exact: true}).first().click();
      const st = page.locator(".map-studio");
      const sheet = st.locator(".ms-sheet");
      await stampRegion(st, name);
      const ink = await st.locator("[data-map-camera] path").first().elementHandle();
      const label = st.locator("[data-map-layer] text").filter({hasText: /^A$/}).first();
      const start = await textBounds(label);
      const [x, y] = await position(sheet);
      await sheet.evaluate((el, {x, y}) => {
        el.dispatchEvent(new WheelEvent("wheel", {clientX: x, clientY: y, deltaY: -50, bubbles: true, cancelable: true}));
      }, {x, y});
      await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector("[data-map-camera]")).transform).a > 1.05);
      const zoomed = await textBounds(label);
      assert(Math.abs(start.width - zoomed.width) < 0.2 && Math.hypot(start.x - zoomed.x, start.y - zoomed.y) > 2);
      assert(await connected(ink));
      if (name === "세계 지도") {
        await page.reload();
        await page.locator(".insert-trigger").waitFor();
      }
    }
  },
  async editMapProjection({page, get}) {
    await page.getByRole("button", {name: "세계 지도", exact: true}).first().click();
    const st = page.locator(".map-studio");
    const sheet = st.locator(".ms-sheet");
    const [x, y] = await position(sheet);
    const project = page.waitForEvent("worker", {predicate: w => w.url().includes("projection.worker")});
    const wheel = deltaY => sheet.evaluate((el, {x, y, deltaY}) => {
      el.dispatchEvent(new WheelEvent("wheel", {clientX: x, clientY: y, deltaY, bubbles: true, cancelable: true}));
    }, {x, y, deltaY});
    const view = st.locator("[data-map-camera]");
    const ready = () => page.waitForFunction(() => {
      const camera = document.querySelector("[data-map-camera]");
      return camera && new DOMMatrix(getComputedStyle(camera).transform).a === 1 &&
        document.querySelector(".ms-sheet [data-region-id]")?.getClientRects().length;
    });
    await ready();
    await wheel(-91);
    await project;
    // Supersede the in-flight view before its geometry comes back.
    await wheel(-70);
    await ready();
    assert(await view.locator("path").first().evaluate(path => path.getAttribute("d").length > 100000));
    await page.getByRole("button", {name: "지도 추가", exact: true}).first().click();
    await sheet.waitFor({state: "hidden"});
    const m = await get();
    assert(Math.abs(m.scale * 360 / m.width - Math.exp(0.322)) < 0.001);
  },
  async editProjectionFallback({page, get}) {
    await page.getByRole("button", {name: "세계 지도", exact: true}).first().click();
    const sheet = page.locator(".map-studio .ms-sheet");
    const region = sheet.locator('[data-region-id="156"]');
    await region.waitFor({state: "visible"});
    const [x, y] = await position(sheet);
    const blocked = page.context().waitForEvent("request", {
      predicate: request => request.url().includes("projection.worker"),
    });
    await page.context().route("**/*projection.worker*.js", route => route.abort("blockedbyclient"));
    await sheet.evaluate((el, {x, y}) => {
      el.dispatchEvent(new WheelEvent("wheel", {clientX: x, clientY: y, deltaY: -90, bubbles: true, cancelable: true}));
    }, {x, y});
    await blocked;
    await region.waitFor({state: "visible"});
    await page.getByRole("button", {name: "지도 추가", exact: true}).first().click();
    await sheet.waitFor({state: "hidden"});
    const m = await get();
    assert(Math.abs(m.scale * 360 / m.width - Math.exp(0.18)) < 0.001);
  },
  async editMapSymbols({page}) {
    await page.getByRole("button", {name: "세계 지도", exact: true}).first().click();
    const st = page.locator(".map-studio");
    const sheet = st.locator(".ms-sheet");
    await st.getByRole("button", {name: "경로 그리기", exact: true}).first().click();
    const b = await sheet.boundingBox();
    for (const part of [0.38, 0.64]) await page.mouse.click(b.x + b.width * part, b.y + b.height * 0.52);
    await page.keyboard.press("Escape");
    const ink = st.locator("[data-map-camera] path").first();
    const label = st.locator("[data-map-layer] text").filter({hasText: /^A$/}).first();
    await label.waitFor();
    const start = await textBounds(label);
    const path = await ink.elementHandle();
    const [x, y] = await position(sheet);
    await sheet.evaluate((el, {x, y}) => {
      el.dispatchEvent(new WheelEvent("wheel", {clientX: x, clientY: y, deltaY: -130, bubbles: true, cancelable: true}));
    }, {x, y});
    await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector("[data-map-camera]")).transform).a > 1.1);
    const zoomed = await textBounds(label);
    assert(Math.abs(start.width - zoomed.width) < 0.2 && Math.abs(start.x - zoomed.x) > 8);
    assert(await connected(path));
  },
};

async function checkCamera({page, get}, name) {
  await page.getByRole("button", {name, exact: true}).first().click();
  const sheet = page.locator(".map-studio .ms-sheet");
  const camera = page.locator(".map-studio [data-map-camera]");
  await camera.locator("path").first().waitFor({state: "attached"});
  const origin = await camera.evaluate((el) => el.style.transform);
  const paths = await camera.evaluateHandle((el) =>
    [...el.querySelectorAll("path")].map(path => [path, path.getAttribute("d")]));
  const [x, y] = await position(sheet);
  await page.mouse.move(x, y);
  await page.mouse.down({button: "middle"});
  await page.mouse.move(x + 43, y + 16, {steps: 6});
  await page.waitForFunction((origin) =>
    document.querySelector("[data-map-camera]")?.style.transform !== origin, origin);
  assert(await paths.evaluate(rows => rows.every(([el, d]) => el.isConnected && el.getAttribute("d") === d)));
  await page.keyboard.press("Escape");
  await page.mouse.up({button: "middle"});
  await page.waitForFunction((origin) =>
    document.querySelector("[data-map-camera]")?.style.transform === origin, origin);
  if (name === "세계 지도") {
    // A return to the original scale must not toggle a zero-width clip.
    // On WebKit that can repaint the entire world twice in a single step.
    await sheet.evaluate((el, {x, y}) => {
      for (const deltaY of [-2.25, 2.25]) for (let i = 0; i < 120; i++)
        el.dispatchEvent(new WheelEvent("wheel", {bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY}));
    }, {x, y});
    await hitState(page, true);
    assert.equal(await camera.evaluate(el => el.parentElement.style.clipPath), "");
  }
  await sheet.evaluate((el, {x, y}) => {
    for (let i = 0; i < 5; i++) el.dispatchEvent(new WheelEvent("wheel", {
      bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: -12,
    }));
  }, {x, y});
  await page.getByRole("button", {name: "지도 추가", exact: true}).first().click();
  await sheet.waitFor({state: "hidden"});
  await page.locator(first).waitFor({state: "attached"});
  const mark = await get();
  if (name === "세계 지도") assert(Math.abs(mark.scale * 360 / mark.width - Math.exp(0.12)) < 0.001);
  else assert(mark.view.km > 0);
}
