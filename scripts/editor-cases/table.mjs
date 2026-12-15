import assert from "node:assert/strict";

async function table({page, wait}) {
  const box = await page.locator(".drawing>svg").boundingBox();
  const press = (k) => page.keyboard.press(k);
  const cell = (name) => page.locator(".table-body").getByRole("gridcell", {name, exact: true});
  const button = (name) => page.getByRole("button", {name, exact: true});
  const edit = page.getByRole("textbox", {name: "라벨 편집", exact: true});
  const count = () => page.locator(".table-body [aria-selected=true]").count();
  const mode = () => page.locator(".table-host").getAttribute("data-mode");
  const value = (id) => page.locator(".table-outlet [data-cell=" + id + "]").inputValue();
  const select = async (a, b) => {
    await cell(a).click();
    if (b) await cell(b).click({modifiers: ["Shift"]});
  };
  const clip = async (text) =>
    page.locator(".table-body").evaluate((el, value) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", value);
      el.dispatchEvent(new ClipboardEvent("paste", {bubbles: true, cancelable: true, clipboardData}));
    }, text);
  await press("q");
  await button("4행 4열").click();
  await page.mouse.move(box.x + 75, box.y + 92);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 76, box.y + box.height - 74, {steps: 5});
  await page.mouse.up();
  await cell("A1").waitFor();
  await wait();
  return {press, cell, button, edit, count, mode, value, select, clip};
}

export default {
  async tableTear(ctx) {
    const {page, wait, shot, get} = ctx;
    const {cell, select, value, press, clip, button} = await table(ctx);
    await select("B2");
    await clip("표제\t20\t30\n15\t35\t45\n10\t40\t60");
    await wait();
    await cell("D3").click({button: "right"});
    await page.getByRole("menuitem", {name: "모서리 가리기"}).hover();
    await page.getByRole("menuitem", {name: "B2부터 오른쪽 아래"}).waitFor();
    await press("Escape");
    await press("Escape");
    await select("D3");
    await cell("D3").click({button: "right"});
    await page.getByRole("menuitem", {name: "모서리 가리기"}).hover();
    await page.getByRole("menuitem", {name: "D3부터 오른쪽 아래"}).click();
    await wait();
    const grip = (id) => button("찢김 시작점 " + id);
    await grip("D3").waitFor();
    const hidden = () => page.locator(".table-body [data-masked]").count();
    assert.equal(await hidden(), 2);
    assert.equal(await value("D3"), "45");
    const ink = () => page.locator(".drawing svg").first().textContent();
    assert(!(await ink()).includes("45"));
    await grip("D3").focus();
    await press("ArrowLeft");
    await wait();
    await grip("C3").waitFor();
    assert.equal(await hidden(), 4);
    await select("B4");
    await button("찢김 계단 추가").click();
    await wait();
    assert.equal(await hidden(), 5);
    assert.equal(await page.locator(".table-side td[data-masked]").count(), 5);
    await shot("table-tear-dock");
    const h = await grip("C3").boundingBox();
    const c = await cell("C3").boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + c.width, h.y + 10, {steps: 6});
    await page.locator(".tear-tip").waitFor();
    await shot("table-tear-move");
    await page.mouse.up();
    await wait();
    assert.equal(await hidden(), 4);
    await button("가린 값 비우기").click();
    await wait();
    assert.equal(await value("C3"), "35");
    assert.equal(await value("D3"), "");
    assert.equal(await value("B4"), "");
    await press("Control+z");
    await wait(250);
    assert.equal(await value("D3"), "45");
    await button("가림 해제").click();
    await wait();
    assert.equal(await hidden(), 0);
    assert.equal((await get()).tear, undefined);
  },
  async tableTornReference({page, open, wait, shot, get}) {
    await open("JSON", "2025-CSAT-kyungje-Q11-T01");
    await page.locator('.layer[data-layer-id="0"] .name').first().click();
    await wait();
    await page.getByRole("button", {name: "찢김 시작점 E3"}).waitFor();
    const cell = page.locator(".table-body").getByRole("gridcell", {name: "D3", exact: true});
    await cell.dblclick();
    const ed = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    assert.equal(await ed.inputValue(), "20");
    await ed.fill("25");
    await ed.press("Enter");
    await wait();
    await shot("table-tear-exam");
    const m = await get();
    assert.equal(m.rows[2].cells[3], "25");
    assert.equal(m.tear.start, "E3");
  },

  async tableDragFill(ctx) {
    const {page, wait, shot} = ctx;
    const {cell, clip, select, value, press, count} = await table(ctx);
    await select("A1");
    await clip("2015년\t2020년\t기존 값\n(가)\t(나)");
    await wait();
    await select("A1", "B2");
    const tip = page.locator(".table-fill-tip");
    const dragTo = async (name) => {
      const b = await page.getByRole("button", {name: "드래그로 셀 채우기"}).boundingBox();
      const d = await cell(name).boundingBox();
      await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(d.x + d.width * 0.42, d.y + d.height * 0.4, {steps: 7});
    };
    await dragTo("D2");
    await tip.waitFor();
    assert.match(await tip.textContent(), /1개 값 덮어쓰기/);
    assert.match(await tip.textContent(), /\(라\)/);
    assert.equal(await value("C1"), "기존 값");
    await shot("table-autofill-preview");
    await page.keyboard.down("Control");
    assert.match(await tip.textContent(), /반복 채우기/);
    assert.match(await tip.textContent(), /\(나\)/);
    await page.keyboard.up("Control");
    await press("Escape");
    await page.mouse.up();
    assert.equal(await count(), 4);
    assert.equal(await value("C1"), "기존 값");
    await dragTo("D2");
    await page.mouse.up();
    await wait();
    assert.equal(await count(), 8);
    assert.equal(await value("D1"), "2030년");
    assert.equal(await value("D2"), "(라)");
    await press("Control+z");
    await wait(280);
    assert.equal(await value("C1"), "기존 값");
    assert.equal(await value("D1"), "");
    await select("A1", "B2");
    await dragTo("B4");
    await page.keyboard.down("Control");
    await page.mouse.up();
    await page.keyboard.up("Control");
    await wait();
    assert.equal(await value("B3"), "2020년");
    assert.equal(await value("B4"), "(나)");
  },

  async tableHeaders(ctx) {
    const {page, wait, shot} = ctx;
    const {select, press, button, clip, value, count} = await table(ctx);
    await select("A1");
    await clip("구분\t갑\t을\t병\n자료\t20\t40\t60\n비율\t2\t4\t6");
    const col = (name) => button(name + "열 선택");
    await col("B").click();
    await col("C").click({modifiers: ["Shift"]});
    assert.equal(await count(), 8);
    const b = await col("B").boundingBox();
    const d = await col("D").boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(d.x + d.width * 0.85, d.y + 6, {steps: 8});
    await page.locator(".table-line-drop").waitFor();
    await shot("table-drag-columns");
    await press("Escape");
    await page.mouse.up();
    await wait();
    assert.equal(await value("B1"), "갑");
    assert.equal(await count(), 8);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(d.x + d.width * 0.85, d.y + 6, {steps: 5});
    await page.mouse.up();
    await wait();
    assert.equal(await value("B1"), "병");
    assert.equal(await value("C1"), "갑");
    assert.equal(await count(), 8);
    await press("Alt+Shift+ArrowLeft");
    await wait();
    assert.equal(await value("B1"), "갑");
    await button("2행 선택").click({button: "right"});
    const menu = page.getByRole("menu", {name: "표 편집"});
    await menu.waitFor();
    await wait();
    await shot("table-row-menu");
    await menu.getByRole("menuitem", {name: "행 복제"}).click();
    await wait();
    assert.equal(await value("A3"), "자료");
    await press("Control+z");
    await wait();
    assert.equal(await value("A3"), "비율");
    await select("B2");
    await press("Shift+F10");
    await menu.waitFor();
    await menu.getByRole("menuitem", {name: "내용 지우기"}).click();
    await wait();
    assert.equal(await value("B2"), "");
  },

  async tableReference({page, open, wait, get, shot}) {
    await open("JSON", "2023-JUN-sahoe-Q15-T01");
    await page.locator('.layer[data-layer-id="0"] .name').first().click();
    await wait();
    const grid = page.locator(".table-body");
    const cell = (name) => grid.getByRole("gridcell", {name, exact: true});
    const input = (id) => page.locator(".table-outlet [data-cell=" + id + "]");
    assert.equal(await grid.getAttribute("aria-colcount"), "13");
    assert.equal(await cell("B1").getAttribute("aria-colspan"), "4");
    await cell("B1").click();
    await page.keyboard.press("ArrowRight");
    assert.equal(await cell("F1").getAttribute("aria-selected"), "true");
    await page.keyboard.press("ArrowDown");
    assert.equal(await cell("F2").getAttribute("aria-selected"), "true");
    await cell("B5").click();
    await cell("M5").click({modifiers: ["Shift"]});
    assert.equal(await page.locator(".cell-address").inputValue(), "B5:M5");
    assert.equal(await page.locator(".table-outlet td[aria-selected=true]").count(), 12);
    await shot("table-kice-selection");
    await page.getByRole("textbox", {name: "선택한 셀 내용"}).fill("50");
    await page.keyboard.press("Enter");
    await wait();
    assert.equal(await input("B5").inputValue(), "50");
    assert.equal(await input("M5").inputValue(), "50");
    await page.keyboard.press("Control+z");
    await wait(300);
    assert.equal(await input("M5").inputValue(), "40");
    await cell("C2")
      .count()
      .then((n) => assert.equal(n, 0));
    await cell("B2").dblclick();
    const ed = page.getByRole("textbox", {name: "라벨 편집", exact: true});
    await ed.fill("2020년");
    await ed.press("Tab");
    await ed.fill("2025년");
    await wait(320);
    await shot("table-kice-next");
    await ed.press("Enter");
    await wait(200);
    const result = await get();
    assert.equal(result.rows[1].cells[1].text, "2020년");
    assert.equal(result.rows[1].cells[2].text, "2025년");
    assert.equal(result.rows[1].cells[2].colSpan, 2);
    assert.equal(result.rows[4].cells.at(-1), "40");
  },

  async tableTouch(ctx) {
    const {page, wait, shot} = ctx;
    const {button, cell, edit} = await table(ctx);
    await page.setViewportSize({width: 390, height: 844});
    await wait(340);
    await cell("B2").tap();
    await wait();
    await shot("table-touch-rail");
    await button("셀 입력").tap();
    await edit.fill("인구");
    await edit.press("Enter");
    await wait();
    await cell("C3").tap();
    await button("셀 블록").tap();
    await wait();
    await shot("table-touch-block");
    assert.equal(await cell("C3").getAttribute("aria-selected"), "true");
    await button("표 편집 메뉴").tap();
    await wait();
    await page.getByRole("menu", {name: "표 편집"}).waitFor();
    await shot("table-touch-menu");
  },
  async tableComposition(ctx) {
    const {page, wait} = ctx;
    const {select, edit, press, mode, value, cell} = await table(ctx);
    await select("A1");
    await cell("A1").evaluate((el) =>
      el
        .closest("[role=grid]")
        .dispatchEvent(new KeyboardEvent("keydown", {key: "Process", code: "KeyM", keyCode: 229, bubbles: true})),
    );
    await edit.waitFor();
    await edit.dispatchEvent("compositionstart");
    await edit.fill("고등학교");
    await edit.dispatchEvent("keydown", {key: "Enter", code: "Enter", isComposing: true, bubbles: true});
    assert.equal(await edit.inputValue(), "고등학교");
    await edit.dispatchEvent("compositionend", {data: "고등학교"});
    await press("F5");
    await wait();
    assert.equal(await mode(), "block");
    assert.equal(await value("A1"), "고등학교");
    await press("Escape");
    await press("m");
    await press("Escape");
    assert.equal(await value("A1"), "고등학교");
  },

  async tableBlock(ctx) {
    const {page, wait, shot, get} = ctx;
    const {press, button, cell, count, mode, edit, select, clip, value} = await table(ctx);
    await select("B2");
    await press("m");
    assert.equal(await edit.inputValue(), "m");
    await edit.fill("셀 블록");
    await press("F5");
    assert.equal(await mode(), "block");
    assert.equal(await value("B2"), "셀 블록");
    await press("F5");
    assert.equal(await mode(), "extend");
    await press("ArrowRight");
    await press("ArrowDown");
    assert.equal(await count(), 4);
    assert.equal(await page.locator(".cell-address").inputValue(), "B2:C3");
    assert.equal(await page.locator(".table-outlet td[aria-selected=true]").count(), 4);
    await shot("table-hwp-block");
    await press("m");
    assert.equal(await cell("B2").getAttribute("aria-colspan"), "2");
    assert.equal(await cell("B2").getAttribute("aria-rowspan"), "2");
    await press("s");
    await button("기존 병합 해제").click();
    await wait();
    assert.equal(await count(), 4);
    await select("C3");
    for (let i = 0; i < 3; i++) await press("F5");
    assert.equal(await count(), 16);
    assert.equal(await mode(), "all");
    await press("Escape");
    assert.equal(await count(), 1);
    await press("F7");
    assert.equal(await count(), 4);
    await press("F8");
    assert.equal(await count(), 4);
    await select("A2");
    await press("Shift+F5");
    for (let i = 0; i < 3; i++) await press("ArrowRight");
    assert.equal(await count(), 4);
    await clip("(가)\t(나)\t\t");
    await press("a");
    assert.equal(await value("D2"), "(라)");
    await select("B3", "D4");
    await press("Enter");
    await edit.fill("없음");
    await edit.press("Control+Enter");
    assert.equal(await value("D3"), "없음");
    assert.equal(await value("B4"), "없음");
    await press("c");
    await page.locator(".paint-picker").waitFor();
    await press("Escape");
    await wait();
    assert(await page.locator(".table-body:focus").count());
    await press("F1");
    await page.getByRole("dialog", {name: "표 단축키"}).waitFor();
    await wait(230);
    await shot("table-hwp-shortcuts");
    await press("Escape");
    await wait();
    const result = await get();
    assert.deepEqual(result.rows[1].cells, ["(가)", "(나)", "(다)", "(라)"]);
    assert.deepEqual(result.rows[3].cells, ["", "없음", "없음", "없음"]);
  },

  async tableTyping(ctx) {
    const {page, wait, get, shot} = ctx;
    const {select, cell, edit, press, clip, value, count} = await table(ctx);
    await cell("A1").dblclick();
    for (const text of ["지역", "갑국", "을국", "병국", "면적"]) {
      await edit.fill(text);
      await edit.press("Tab");
    }
    await page.keyboard.type("100");
    await press("Tab");
    await page.keyboard.type("200");
    await press("Tab");
    await page.keyboard.type("300");
    await press("Enter");
    await wait(250);
    assert.equal(await value("A2"), "면적");
    assert.equal(await value("B2"), "100");
    assert.equal(await value("D2"), "300");
    await select("B3", "D4");
    await clip("0");
    await wait(150);
    assert.equal(await value("C4"), "0");
    await press("Control+z");
    await wait(260);
    assert.equal(await value("C4"), "");
    await press("Control+Shift+z");
    await wait(260);
    assert.equal(await value("C4"), "0");
    const addr = page.getByRole("textbox", {name: "셀 주소", exact: true});
    await addr.fill("a2:c3");
    await addr.press("Enter");
    assert.equal(await count(), 6);
    await page.locator(".table-outlet [data-cell=B2]").click();
    assert.equal(await cell("B2").getAttribute("aria-selected"), "true");
    await page.locator(".table-outlet [data-cell=D3]").click({modifiers: ["Control"]});
    assert.equal(await count(), 2);
    await shot("table-sidebar-sync");
    const result = await get();
    assert.deepEqual(result.rows[0].cells, ["지역", "갑국", "을국", "병국"]);
    assert.deepEqual(result.rows[1].cells, ["면적", "100", "200", "300"]);
  },

  async tableSizeKeys(ctx) {
    const {page, wait, shot} = ctx;
    const {select, cell, press, button} = await table(ctx);
    const width = async (id) => (await cell(id).boundingBox()).width;
    const height = async (id) => (await cell(id).boundingBox()).height;
    const total = async () => (await page.locator(".table-body").boundingBox()).width;
    const initial = await total(),
      w = await width("A1"),
      h = await height("A1");
    await select("B2");
    await press("F5");
    await press("Control+ArrowRight");
    assert((await width("B1")) > w + 0.5);
    const extra = await total();
    assert(extra > initial + 0.5);
    await press("Alt+ArrowLeft");
    assert(Math.abs((await total()) - extra) < 0.1);
    assert((await width("C1")) > w + 0.5);
    await press("Shift+ArrowRight");
    assert((await width("B2")) > (await width("B1")) + 0.5);
    await shot("table-local-seam");
    await press("Shift+ArrowLeft");
    assert(Math.abs((await width("B2")) - w) < 0.1);
    await press("Control+ArrowDown");
    assert((await height("B2")) > h + 0.5);
    await select("B1", "C2");
    await press("w");
    await press("h");
    assert(Math.abs((await height("B1")) - (await height("B2"))) < 0.1);
    assert(Math.abs((await width("C1")) - (await width("B1"))) < 0.1);
    await select("B2");
    await press("F5");
    await press("s");
    await button("2 × 2").click();
    await shot("table-split-grid");
    await button("나누기").click();
    await wait();
    assert.equal(await cell("A2").getAttribute("aria-rowspan"), "2");
    assert.equal(await cell("B1").getAttribute("aria-colspan"), "2");
    await press("l");
    const panel = page.getByRole("dialog", {name: "셀 테두리 설정"});
    await panel.waitFor();
    await panel.getByRole("button", {name: "이중선"}).click();
    await panel.getByRole("button", {name: "바깥쪽 테두리"}).click();
    await wait();
    await shot("table-cell-border");
    await panel.getByRole("button", {name: "완료"}).click();
    await wait();
    assert((await page.locator(".drawing .mark-path path").count()) > 0);
    await press("Alt+Insert");
    await button("열").click();
    await page.getByRole("spinbutton", {name: "추가할 개수"}).fill("2");
    await button("추가").click();
    await wait();
    assert.equal(await page.locator(".table-body").getAttribute("aria-colcount"), "7");
    await press("Alt+Delete");
    await page.getByRole("dialog", {name: "행·열 삭제"}).getByRole("button", {name: "삭제"}).click();
    await wait();
    assert.equal(await page.locator(".table-body").getAttribute("aria-colcount"), "5");
  },
};
