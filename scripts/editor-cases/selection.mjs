import assert from "node:assert/strict";

const multiFrame = ".gizmo .layer-batch .multi-active";

// Capture the last drag sample plus every painted position up to four
// frames after the drop. A final DOM assertion misses a brief
// return to the original coordinates, or a frame with an empty overlay.
async function releaseBatch(page, layers, dx, dy) {
  const selectors = [...layers.map((l) => l.selector), multiFrame, ".board"];
  await page.evaluate((selectors) => {
    const old = document.querySelector(".drawing > svg");
    // Literal coordinates can be committed on the original SVG. In that
    // case the temporary CSS translations must all have been retired.
    const moving = [...old.querySelectorAll("g[style]")].filter(el => el.style.translate);
    const committed = () => !old.isConnected || (moving.length && moving.every(el => !el.style.translate));
    const read = () =>
      selectors.map((sel) => {
        const rect = document.querySelector(sel)?.getBoundingClientRect();
        return rect && [rect.x, rect.y, rect.width, rect.height];
      });
    const frames = [read()];
    window.dragFrames = new Promise((resolve) => {
      let settled = 0;
      const sample = () => {
        frames.push(read());
        settled = committed() ? settled + 1 : 0;
        if (settled >= 4) resolve(frames);
        else if (frames.length > 120) resolve([]);
        else requestAnimationFrame(sample);
      };
      window.addEventListener("pointerup", () => requestAnimationFrame(sample), {once: true, capture: true});
    });
  }, selectors);
  await page.mouse.up();
  const frames = await page.evaluate(() => window.dragFrames);
  assert.ok(frames.length >= 5, "The dropped drawing must retire the temporary translation");
  const [target] = frames;
  for (const [i, {before, fixed}] of layers.entries()) {
    assert.ok(
      Math.abs(target[i][0] - before.x - (fixed ? 0 : dx)) < 0.25 &&
        Math.abs(target[i][1] - before.y - (fixed ? 0 : dy)) < 0.25,
      JSON.stringify({dx, dy, layer: selectors[i], before, target: target[i]}),
    );
  }
  for (const [j, frame] of frames.entries())
    for (const [i, r] of frame.entries()) {
      assert.ok(
        r?.length === 4 && r.every((n, k) => Math.abs(n - target[i][k]) < 0.5),
        JSON.stringify({frame: j, selector: selectors[i], target: target[i], actual: r}),
      );
    }
}
// Use the same bounding method before and after release. Browser automation
// APIs can include the stroke around a Vega group, unlike the DOM rectangle.
const bounds = async (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const {x, y, width, height} = el.getBoundingClientRect();
      return {x, y, width, height};
    });
async function captureLayers(page, selectors, fixed = []) {
  return Promise.all(
    selectors.map(async (selector, i) => ({selector, before: await bounds(page, selector), fixed: fixed.includes(i)})),
  );
}
export default {
  async dropVectors({page, wait}) {
    const board = await page.locator(".board").boundingBox();
    const pt = (x, y) => [board.x + (x * board.width) / 660, board.y + (y * board.width) / 660];
    const selectors = (keys) => keys.map((id) => '.drawing [data-layer="' + id + '"]');
    for (const p of [
      [119, 100],
      [307, 188],
      [429, 130],
    ]) {
      await page.keyboard.press("r");
      await page.mouse.click(...pt(...p));
      await wait();
    }
    await page.keyboard.down("Shift");
    await page.mouse.click(...pt(144, 120));
    await page.keyboard.up("Shift");
    await page.locator(multiFrame).waitFor();
    const layers = await captureLayers(page, selectors([0, 1, 2]), [1]);
    const pull = async (items, dx, dy, lock = false) => {
      const {before} = items[0],
        x = before.x + before.width / 2,
        y = before.y + before.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.keyboard.down("Control");
      if (lock) await page.keyboard.down("Shift");
      await page.mouse.move(x + dx, y + dy, {steps: 6});
      await wait(60);
      await releaseBatch(page, items, dx, lock ? 0 : dy);
      if (lock) await page.keyboard.up("Shift");
      await page.keyboard.up("Control");
    };
    // Shift selects separated rectangles, then constrains the drag while Ctrl bypasses snapping.
    await pull(layers, 63, 17, true);
    await page.keyboard.press("Control+g");
    await page.locator('.drawing [data-layer="0.0"],.drawing [data-layer="1.0"]').first().waitFor();
    await page.keyboard.press("Control+a");
    await page.locator(multiFrame).waitFor();
    // Zoom to a mixed selection of a group and a free rectangle.
    await page.keyboard.press("Shift+Digit2");
    await wait(220);
    const zoomed = await page.locator(".board").boundingBox();
    assert(Math.abs(zoomed.width - board.width) > 3);
    const grouped = await captureLayers(page, selectors([0, 1]));
    await pull(grouped, -36, 28);
    await page.keyboard.press("Control+z");
    await wait(250);
    for (const {selector, before} of grouped) assert.deepEqual(await bounds(page, selector), before);
  },

  async dropFrames({page, wait}) {
    // Embedded images make the SVG update span several frames.
    await page.locator(".start-drawing").getByText("삽화·주석", {exact: true}).click();
    const studio = page.locator(".art-studio");
    await studio.getByRole("button", {name: "해안 침식 지형", exact: true}).click();
    await studio.locator(".ink-board image").waitFor();
    await studio.getByRole("button", {name: "삽화 넣기", exact: true}).click();
    const first = page.locator('.drawing [data-layer="0"] image');
    await first.waitFor();
    // The inserted layer renders before the modal finishes its draft save.
    await studio.waitFor({state: "detached"});
    await page.keyboard.press("Control+d");
    await page.locator('.drawing [data-layer="1"] image').waitFor();
    await page.keyboard.press("Control+a");
    const frame = page.locator(multiFrame);
    await frame.waitFor();
    const before = await first.boundingBox();
    const x = before.x + before.width / 2,
      y = before.y + before.height / 2;
    async function gesture(dx, dy) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, {steps: 5});
      await wait(65);
    }
    await gesture(-84, 27);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.deepEqual(await first.boundingBox(), before);
    const layers = await captureLayers(page, ['.drawing [data-layer="0"] image', '.drawing [data-layer="1"] image']);
    await gesture(121, -68);
    await releaseBatch(page, layers, 121, -68);
    assert.equal(
      await page.locator('.drawing [data-layer][style*="translate"], .gizmo .layer-batch[style*="translate"]').count(),
      0,
    );
    await page.keyboard.press("Control+z");
    await wait();
    assert.deepEqual(await first.boundingBox(), before);
    await frame.waitFor();
    // Returning to the starting point is still a drag. A subsequent click
    // on a member of the selection is how the author drills back into it.
    await gesture(18, -9);
    await page.mouse.move(x, y);
    await page.mouse.up();
    await wait();
    assert.ok(await frame.isVisible());
    assert.deepEqual(await first.boundingBox(), before);
    await page.mouse.click(x, y);
    await frame.waitFor({state: "hidden"});
    assert.deepEqual(await first.boundingBox(), before);
  },

  async figma({page, fresh, wait, click, shot, attr, get, insert, handle, drag}) {
    await insert("가계도");

    const people = await get();
    assert.match(await page.locator(".measurement text").textContent(), /×/);
    const a = handle(/^구성원 1$/),
      b = handle(/^구성원 3$/);
    const mid = async (h) => {
      const b = await h.boundingBox();
      return {x: b.x + b.width / 2, y: b.y + b.height / 2};
    };
    const p = await mid(a),
      q = await mid(b);
    await page.mouse.move(q.x, q.y);
    await page.mouse.down();
    await page.mouse.move(p.x - 2, q.y + 1, {steps: 6});
    await wait();
    assert.equal(await page.locator(".smart-guides line").count(), 1);
    assert.match(await page.locator(".readout text").textContent(), /X /);
    await shot("figma-align");
    await page.mouse.up();
    await wait();
    assert.equal((await get()).members[2].x, people.members[0].x);
    assert.equal(await page.locator(".smart-guides").count(), 0);
    assert.equal(await page.locator(".measurement").count(), 0);
    await page.keyboard.press("Escape");
    await wait();
    assert.equal(await page.locator(".measurement").count(), 1);
    await page.keyboard.down("Alt");
    await drag(a, 23, 13);
    await page.keyboard.up("Alt");
    const moved = await get();
    assert(moved.x > people.x && moved.y > people.y);
    assert.equal(moved.members[0].x, people.members[0].x);
    const grip = page.locator(".branch-ridges .control-surface").first();
    const size = await grip.boundingBox();
    await page.keyboard.press("Equal");
    await wait();
    await page.keyboard.press("Equal");
    await wait();
    const scaled = await grip.boundingBox();
    assert(Math.abs(scaled.width - size.width) < 0.05);
    assert(Math.abs(scaled.height - size.height) < 0.05);
    await fresh();
    await insert("천체");
    const knob = page.locator("[data-gizmo=rotate] .orbit-knob .handle-target").first();
    await page.keyboard.down("Shift");
    await drag(knob, -26, 55);
    await page.keyboard.up("Shift");
    const turn = await get();
    assert(turn.orbits[0].rotation > 0 && turn.orbits[0].rotation % 15 === 0);
    await shot("figma-rotate");
    await fresh();
    await insert("피스톤");
    const initial = await get();
    await page.keyboard.down("Shift");
    await drag(handle(/^용기 A 이동$/), 28, 13);
    await page.keyboard.up("Shift");
    const held = await get();
    assert(held.vessels[0].x > initial.vessels[0].x);
    assert.equal(held.vessels[0].y, initial.vessels[0].y);
    const slider = page.locator(".piston-grip .control-surface").first();
    const c = await mid(slider);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x - 4, c.y + 21, {steps: 6});
    await wait();
    assert.match(await page.locator(".readout text").textContent(), /%/);
    await shot("figma-piston");
    await page.mouse.up();
    await wait();
    assert.equal(await page.locator(".readout").count(), 0);
  },
  async multi({page, wait, click, shot, attr, json, get}) {
    const box = await page.locator(".board").boundingBox();
    const z = box.width / 660;
    const pt = (x, y) => [box.x + z * x, box.y + z * y];
    const mouse = async (x, y, opts = {}) => {
      await page.mouse.click(...pt(x, y), opts);
      await wait(230);
    };
    const press = async (k) => {
      await page.keyboard.press(k);
      await wait(260);
    };
    const drawRect = async (x, y) => {
      await press("r");
      await mouse(x, y);
    };
    const picked = async (n) =>
      assert.equal(await page.locator('.layer.picked[data-layer-id]:not([data-layer-id=""])').count(), n);
    const values = async () => (await json()).marks.map((m) => [m.encode.update.x.value, m.encode.update.y.value]);
    const range = async (x, y, a, b, mods = []) => {
      for (const m of mods) await page.keyboard.down(m);
      await page.mouse.move(...pt(x, y));
      await page.mouse.down();
      await page.mouse.move(...pt(a, b), {steps: 8});
      await page.mouse.up();
      await wait(270);
      for (const m of mods) await page.keyboard.up(m);
    };
    await drawRect(50, 85);
    await drawRect(215, 144);
    await drawRect(504, 90);
    const start = await values();
    assert.equal(start.length, 3);
    await page.keyboard.down("Shift");
    await mouse(75, 102);
    await page.keyboard.up("Shift");
    await picked(2);
    await shot("multi-two");
    await range(75, 100, 95, 112, ["Control", "Shift"]);
    const dragValues = await values();
    assert.ok(Math.abs(dragValues[0][0] - start[0][0] - 20) < 0.01);
    assert.equal(dragValues[0][1], start[0][1]);
    assert.deepEqual(dragValues[1], start[1]);
    assert.ok(Math.abs(dragValues[2][0] - start[2][0] - 20) < 0.01);
    await press("Control+z");
    assert.deepEqual(await values(), start);
    await picked(2);
    await press("Escape");
    await page.mouse.move(...pt(22, 58));
    await page.mouse.down();
    await page.mouse.move(...pt(617, 240), {steps: 5});
    await wait();
    await shot("multi-marquee");
    await page.mouse.up();
    await wait(210);
    await picked(3);
    await shot("multi-3");
    await attr("위쪽 정렬").click();
    await wait(210);
    const aligned = await values();
    assert.equal(aligned[0][1], aligned[1][1]);
    assert.equal(aligned[0][1], aligned[2][1]);
    await attr("가로 간격 균등하게").click();
    await wait(210);
    const spaced = await values();
    assert(Math.abs(2 * spaced[1][0] - spaced[0][0] - spaced[2][0]) < 0.03);
    await page.getByLabel("선 굵기", {exact: true}).fill("2.5");
    await page.getByLabel("선 굵기", {exact: true}).press("Enter");
    await wait(260);
    assert((await json()).marks.every((m) => m.encode.update.strokeWidth.value === 2.5));
    await mouse(70, 101, {button: "right"});
    await shot("multi-menu");
    await page.getByRole("menuitem", {name: /그룹으로 묶기/}).click();
    await wait(380);
    const wrapper = await get();
    assert.equal(wrapper.type, "group");
    assert.equal(wrapper.marks.length, 3);
    await picked(1);
    await press("Control+ArrowDown");
    await press("Shift+ArrowDown");
    await press("Control+Shift+g");
    await picked(3);
    assert.equal((await values())[0][1], aligned[0][1] + 10);
    await press("Control+g");
    await page.keyboard.down("Control");
    await mouse(75, 108);
    await page.keyboard.up("Control");
    assert.equal(await page.locator('.layer[data-layer-id="0.0"].picked').count(), 1);
    await press("Escape");
    await press("Control+Shift+g");
    await press("Escape");
    await page.locator('.layer[data-layer-id="0"] .name').click();
    await page.locator('.layer[data-layer-id="2"] .name').click({modifiers: ["Shift"]});
    await picked(3);
    await page.locator('.layer[data-layer-id="1"] .name').click({modifiers: ["Control"]});
    await picked(2);
    await press("Control+d");
    assert.equal((await json()).marks.length, 5);
    await picked(2);
    await press("Backspace");
    assert.equal((await json()).marks.length, 3);
    await press("Control+a");
    await picked(3);
    await press("Control+c");
    await press("Control+v");
    assert.equal((await json()).marks.length, 6);
    await picked(3);
    await press("Control+Shift+h");
    assert.equal(await page.locator(".layer.dim").count(), 3);
    await press("Control+z");
    assert.equal(await page.locator(".layer.dim").count(), 0);
    await page.locator('.layer[data-layer-id="3"] .name').click({button: "right"});
    assert.equal(await page.getByRole("menu", {name: "선택 메뉴"}).count(), 1);
    await press("Escape");
    await picked(3);
  },
  async manyparts({page, fresh, wait, click, shot, attr, get, insert, tap, drag, h}) {
    await insert("순서도와 분기");
    const first = await get();
    const n = (i) => h("N" + i + " 도형 이동", ".part-hit");
    const shiftTap = async (el) => {
      await page.keyboard.down("Shift");
      await tap(el);
      await page.keyboard.up("Shift");
    };
    await tap(n(3));
    await shiftTap(n(4));
    const count = async (size) => assert.equal(await page.locator(".selection-item").count(), size);
    await count(2);
    await shot("parts-pair");
    await drag(n(4), 27, -13);
    const pair = await get();
    const a = pair.nodes[2],
      b = pair.nodes[3];
    assert(a.x > first.nodes[2].x);
    assert(b.x > first.nodes[3].x);
    assert.deepEqual(pair.nodes.slice(0, 2), first.nodes.slice(0, 2));
    assert(Math.abs(a.x - b.x - (first.nodes[2].x - first.nodes[3].x)) < 0.05);
    await count(2);
    await page.keyboard.press("Control+z");
    await wait();
    await count(2);
    assert.deepEqual((await get()).nodes, first.nodes);
    await shiftTap(n(1));
    await count(3);
    await attr("왼쪽 정렬").click();
    await wait(270);
    const line = await get();
    const xs = [0, 2, 3].map((i) => line.nodes[i].x - line.nodes[i].width / 2);
    assert(Math.max(...xs) - Math.min(...xs) < 0.04);
    await page.keyboard.press("Control+z");
    await wait();
    await shiftTap(n(1));
    await count(2);
    await page.keyboard.press("Shift+ArrowRight");
    await wait();
    assert.equal((await get()).nodes[2].x, first.nodes[2].x + 10);
    const box = await n(4).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, {button: "right"});
    await wait(230);
    await shot("parts-context");
    await page.getByRole("menuitem", {name: /선택 요소 삭제/}).click();
    await wait(230);
    const left = await get();
    assert.equal(left.nodes.length, 2);
    assert.equal(left.links.length, 1);
    await page.keyboard.press("Control+z");
    await wait();
    await count(2);
    await page.keyboard.press("Escape");
    await wait();
    assert.equal(await page.locator(".multi-inspector").count(), 0);
    await fresh();
    await insert("계단형 그래프");
    const k = await get();
    await tap(h("F 구간 1 높이"));
    await shiftTap(h("F 구간 2 높이"));
    await count(2);
    await drag(h("F 구간 1 높이"), 0, 16);
    const r = (await get()).series[0].intervals;
    assert(r[0].value < k.series[0].intervals[0].value && r[1].value < k.series[0].intervals[1].value);
    assert.equal(r[2].value, k.series[0].intervals[2].value);
    await shot("multi-steps");
    await tap(h("F 구간 1 높이"));
    assert.equal(await page.locator(".multi-inspector").count(), 0);
    assert.deepEqual((await get()).series[0].intervals, r);
  },
  async inline({page, fresh, wait, click, shot, get, insert}) {
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    const printed = (v, i = 0) => page.locator(".drawing text").filter({hasText: v}).nth(i);
    const dbl = async (el) => {
      const b = await el.boundingBox();
      assert(b);
      await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
      await edit.waitFor();
      assert.equal(
        await edit.evaluate((t) => t.selectionEnd - t.selectionStart),
        (await edit.inputValue()).length,
      );
    };
    const commit = async (value, key = "Enter") => {
      await edit.fill(value);
      await edit.press(key);
      await edit.waitFor({state: "hidden"});
      await wait(260);
    };
    await insert("순서도와 분기");
    await dbl(printed("조건을"));
    assert.equal(await edit.inputValue(), "조건을\n만족하는가?");
    await shot("inline-flow");
    await edit.fill("실험");
    await edit.press("Shift+Enter");
    await page.keyboard.insertText("조건");
    assert.equal(await edit.inputValue(), "실험\n조건");
    await edit.press("Control+Enter");
    await wait(280);
    assert.equal((await get()).nodes[1].label.text, "실험\n조건");
    await page.keyboard.press("Control+z");
    await wait(260);
    assert.equal((await get()).nodes[1].label.text, "조건을\n만족하는가?");
    await page.keyboard.press("Control+Shift+z");
    await wait(260);
    await dbl(printed("조건"));
    await commit("취소할 내용", "Escape");
    assert.equal((await get()).nodes[1].label.text, "실험\n조건");
    await dbl(printed("A"));
    await commit("B");
    await dbl(printed("B", 1));
    await commit("반복");
    const n = (await get()).nodes;
    assert.equal(n[2].label.text, "B");
    assert.equal(n[3].label.text, "반복");
    const rect = await printed("반복").boundingBox();
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2, {button: "right"});
    await page.getByRole("menuitem", {name: /텍스트 편집/}).click();
    await edit.waitFor();
    await edit.fill("다른 값");
    await page.mouse.click(rect.x - 128, rect.y - 180);
    await wait(320);
    assert.equal((await get()).nodes[3].label.text, "다른 값");
    await fresh();
    await insert("자료표");
    await dbl(printed(/^20$/, 1));
    assert.equal(await edit.inputValue(), "20");
    await commit("45");
    assert.equal((await get()).rows[2].cells[1], 45);
    assert.equal((await get()).rows[1].cells[2], 20);
    await fresh();
    await insert("텍스트");
    await dbl(printed("텍스트"));
    await commit("화학\n반응");
    const native = (await get()).encode.update;
    assert.equal(native.text.value, "화학\n반응");
    assert.equal(native.lineBreak.value, "\n");
    await page.keyboard.press("F2");
    await edit.waitFor();
    await commit("측정");
    await fresh();
    await page.keyboard.press("t");
    const art = await page.locator(".board").boundingBox();
    await page.mouse.click(art.x + 90, art.y + 80);
    await edit.waitFor();
    assert.equal(await edit.inputValue(), "텍스트");
    await commit("바로 입력");
    assert.equal((await get()).encode.update.text.value, "바로 입력");
    await fresh();
    await insert("계단형 그래프");
    const math = page.locator(".drawing text[data-label-index]").filter({hasText: "2"}).first();
    await dbl(math);
    assert.equal(await edit.inputValue(), "*t*_2");
    await commit("*t*_{초기}");
    assert.equal((await get()).series[0].intervals[1].tick.text, "*t*_{초기}");
    await click("내보내기");
    const [download] = await Promise.all([page.waitForEvent("download"), click("SVG · 보이는 레이어")]);
    const exported = await (await download.createReadStream()).toArray();
    const svg = Buffer.concat(exported).toString();
    assert(!/kice-text-|kice-layer-|data-layer|data-label-index|inline-field/.test(svg));
    assert(svg.includes("초기"));
  },
  async inlinemore({page, fresh, wait, click, shot, attr, get, insert}) {
    const field = page.getByRole("textbox", {name: "라벨 편집"});
    const dbl = async (value, i = 0) => {
      const el = page.locator(".drawing text").filter({hasText: value}).nth(i);
      const b = await el.boundingBox();
      assert(b, String(value));
      await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
      await field.waitFor();
      return field.inputValue();
    };
    const edit = async (value) => {
      await field.fill(value);
      await field.press("Enter");
      await field.waitFor({state: "hidden"});
      await wait(260);
    };
    await insert("분수");
    assert.equal(await dbl("분모"), "분모");
    await edit("아래");
    const fraction = await get();
    assert.equal(fraction.numerator, "분자");
    assert.equal(fraction.denominator, "아래");
    await fresh();
    await insert("막대그래프");
    assert.equal(await dbl(/^나$/), "나");
    await edit("항목");
    const bars = await get();
    assert.equal(bars.data[0].values[1].category, "항목");
    await fresh();
    await insert("벤 다이어그램");
    assert.equal(await dbl(/^B$/), "B");
    await field.fill("A");
    await field.press("Enter");
    await wait(110);
    assert(await field.isVisible());
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    await edit("C");
    const set = await get();
    assert.deepEqual(set.regions[0].members, ["A", "C"]);
    assert.equal(set.sets[1].name, "C");
    await fresh();
    await insert("분자 구조");
    assert.equal(await dbl(/^H$/, 1), "H");
    await edit("Cl");
    assert.deepEqual((await get()).chain, ["H", "O", "Cl"]);
    await fresh();
    await insert("기간표와 지질 시대");
    assert.equal(await dbl("고생대"), "고생대");
    await field.dispatchEvent("compositionstart");
    await field.fill("한");
    await field.press("Enter");
    assert(await field.isVisible());
    await field.dispatchEvent("compositionend");
    await edit("고생대 말");
    assert.equal((await get()).rows[0].periods[0].label.text, "고생대 말");
    await fresh();
    const doc = {
      figureVersion: 1,
      page: {width: 540, height: 278},
      marks: [
        {
          type: "group",
          encode: {update: {x: {value: 77}, y: {value: 42}}},
          marks: [
            {
              type: "flowDiagram",
              x: 215,
              y: 65,
              nodes: [{id: "N1", x: 0, y: 0, width: 150, height: 62, label: {text: "라벨"}}],
              annotations: [
                {x: -42, y: 78, text: "기울기", angle: -21, fontSize: 20},
                {x: 65, y: 72, text: "라벨"},
              ],
            },
          ],
        },
      ],
    };
    await attr("JSON 편집").click();
    await page.locator("textarea.code").fill(JSON.stringify(doc));
    await click("적용");
    await wait(320);
    assert.equal(await dbl("기울기"), "기울기");
    await shot("inline-rotate");
    await edit("안내");
    const nested = (await get()).marks[0];
    assert.equal(nested.annotations[0].text, "안내");
    assert.equal(nested.annotations[0].angle, -21);
    assert.equal(nested.nodes[0].label.text, "라벨");
    await page.keyboard.press("Equal");
    await wait();
    assert.equal(await dbl("라벨", 1), "라벨");
    await edit("주석");
    assert.equal((await get()).marks[0].annotations[1].text, "주석");
  },
};
