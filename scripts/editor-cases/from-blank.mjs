import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {selectChoice} from "./select.mjs";

// Browser coordinate conversion can differ by fractions of a pixel between platforms.
function compareDownload(actual, expected, path) {
  if (typeof expected === "number") {
    assert.equal(typeof actual, "number", path);
    assert(
      Math.abs(actual - expected) <= Math.max(0.035, Math.abs(expected) * 0.00015),
      `${path} had ${actual}, expected ${expected}`,
    );
  } else if (expected && typeof expected === "object") {
    assert.equal(Array.isArray(actual), Array.isArray(expected), path);
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), path);
    for (const key of Object.keys(expected)) compareDownload(actual[key], expected[key], path + "." + key);
  } else {
    assert.equal(actual, expected, path);
  }
}

// Reproduce the originals from empty artboards. These exercises deliberately
// use only the same gestures, inputs and downloads available to the author.
async function board({page, wait, click, shot, h, drag}, id, width, height) {
  const button = (name) => page.getByRole("button", {name, exact: true});
  const tool = (key) => page.keyboard.press(key);
  const edit = page.getByRole("textbox", {name: "라벨 편집"});
  await click("기출 보며 그리기");
  await page.locator(".library .search input").fill(id);
  await page.locator(".results button").first().click();
  await button("겹치기").click();
  await wait();
  assert.equal(await page.locator(".drawing [data-layer]").count(), 0);
  const b = await page.locator(".drawing > svg").boundingBox();
  const z = b.width / width;
  assert(Math.abs(b.height - z * height) < 0.03);
  const numbers = async (name, v) => {
    const el = page.getByRole("spinbutton", {name, exact: true}).first();
    await el.fill(String(v));
    await el.press("Enter");
    await wait(85);
  };
  const color = async (name, v) => {
    const el = page.locator(".paint-field").getByLabel(name, {exact: true});
    await el.fill(v);
    await el.press("Enter");
  };
  const stroke = async (x, y, x2, y2) => {
    await page.keyboard.down("Control");
    await page.mouse.move(b.x + z * x, b.y + z * y);
    await page.mouse.down();
    await page.mouse.move(b.x + z * x2, b.y + z * y2, {steps: 5});
    await page.mouse.up();
    await page.keyboard.up("Control");
    await wait(120);
  };
  const clickAt = async (x, y) => {
    await page.keyboard.down("Control");
    await page.mouse.click(b.x + z * x, b.y + z * y);
    await page.keyboard.up("Control");
  };
  const enter = async (text) => {
    await edit.fill(text);
    await edit.press("Enter");
    await wait(155);
  };
  const write = async (x, y, text, fs) => {
    await tool("t");
    if (fs) await numbers("글자 크기", fs);
    await clickAt(x, y);
    await enter(text);
  };
  const dimension = async (x, y, x2, y2, base, dx, dy, text, head = 10.8) => {
    await tool("d");
    await stroke(x, y, x2, y2);
    await numbers("치수선 위치", base);
    await wait(100);
    await drag(h("보조선 1 표기", ".part-outline"), dx * z, dy * z);
    const label = page.locator(".drawing text[data-label-index]").last();
    const pos = await label.boundingBox();
    await page.mouse.dblclick(pos.x + pos.width / 2, pos.y + pos.height / 2);
    await enter(text);
    await numbers("화살촉 크기", head);
    await numbers("연장 길이", 4.5);
  };
  async function finish() {
    await shot(id + "-tracing");
    await tool("Shift+r");
    await page.locator(".board-label").click();
    await page.mouse.move(15, 10);
    await wait();
    await shot(id + "-drawn");
    const save = async (pattern, ext) => {
      await button("내보내기").click();
      const pending = page.waitForEvent("download");
      await page.getByRole("menuitem", {name: pattern}).click();
      const file = await pending;
      const name = "test-results/science-editor/" + id + ext;
      await file.saveAs(name);
      const contents = await readFile(name, "utf8");
      assert.doesNotMatch(contents, /<image\b|\/library\/|data:image|trace-image|data-label-index/);
      return contents;
    };
    const doc = JSON.parse(await save(/^Figure JSON/, ".figure.json"));
    const svg = await save(/^SVG/, ".svg");
    assert.match(svg, new RegExp('viewBox="0 0 ' + width + " " + height + '"'));
    assert.deepEqual(doc.page, {width, height});
    assert(!doc.marks.some((m) => m.type === "image"));
    // The spring rig exercise is an alternative construction using individual assets.
    if (id !== "2027-JUN-physics1-Q10-F01") {
      const fixture = JSON.parse(await readFile("examples/reference/" + id + ".figure.json", "utf8"));
      compareDownload(doc, fixture, id);
    }
    return doc.marks;
  }
  const place = async (kind, x, y) => {
    if (!(await page.locator(".asset-search").count())) await button("에셋").click();
    const key = "device-" + kind;
    const search = page.locator(".asset-search input");
    await search.fill(key);
    await page
      .locator('[data-asset="' + key + '"]')
      .dragTo(page.locator(".board"), {targetPosition: {x: x * z, y: y * z}});
    await wait(200);
  };
  const option = async (label, choice) => {
    await selectChoice(page.getByRole("combobox", {name: label, exact: true}).first(), {label: choice});
    await wait(135);
  };
  const label = async (name, text, x, y, fs) => {
    const input = page.getByRole("textbox", {name, exact: true}).first();
    await input.fill(text);
    await page.keyboard.press("Tab");
    await wait(120);
    if (x === undefined && y === undefined && fs === undefined) return;
    const pos = page
      .locator("details")
      .filter({has: page.getByText(name + " 배치", {exact: true})})
      .last();
    const title = page.getByText(name + " 배치", {exact: true}).last();
    await title.click();
    for (const [title, value] of [
      ["가로 이동", x],
      ["세로 이동", y],
      ["글자 크기", fs],
    ]) {
      if (value === undefined) continue;
      const field = pos.getByRole("spinbutton", {name: title, exact: true});
      await field.fill(String(value));
      await field.press("Enter");
      await wait(90);
    }
    await title.click();
  };
  const point = (x, y) => [b.x + z * x, b.y + z * y];
  return {stroke, numbers, color, write, tool, clickAt, dimension, finish, button, place, option, label, point};
}
async function circularMotion(ctx, double) {
  const id = double ? "2024-CSAT-physics2-Q09-F01" : "2026-CSAT-physics2-Q06-F01";
  const w = double ? 408 : 258,
    h = double ? 423 : 258;
  const {tool, numbers, color, stroke, write, button, finish} = await board(ctx, id, w, h);
  const x = double ? 175.9 : 128.4,
    y = double ? 199.8 : 139.7,
    r = double ? 62.2 : 79.9;
  for (const size of double ? [r, r * 2] : [r]) {
    await tool("o");
    await color("선 색상", "000000");
    await numbers("선 굵기", double ? 0.8 : 1.15);
    await stroke(x, y, x + size, y);
    await button("없음").click();
    await ctx.wait();
    await button("점선").click();
    await ctx.wait();
    await numbers("선 길이", double ? 3 : 4);
    await numbers("공백", double ? 3.015 : 3.85);
    await numbers("점선 시작 위치", double ? (size === r ? 0 : 2.95) : 2.15);
    await ctx.shot(id + "-orbit");
  }
  const arrow = async (a, b, c, d, width, head) => {
    await tool("Shift+l");
    await numbers("선 굵기", width);
    await stroke(a, b, c, d);
    await numbers("화살촉 크기", head);
  };
  await arrow(9.7, y, double ? 359.8 : 247.9, y, 1.1, 14.5);
  await arrow(x, double ? 364.5 : 245.5, x, double ? 20.5 : 8.4, 1.1, 14.5);
  const points = double
    ? [
        [x - 2 * r, y, x - 2 * r, y - 40],
        [x - r, y, x - r, y - 40],
      ]
    : [
        [x - r, y, x - r, y + 46.5],
        [x, y - r, x - 45.5, y - r],
      ];
  for (const [u, v, a, b] of points) await arrow(u, v, a, b, 1.68, double ? 14 : 12.5);
  for (const [u, v] of points) {
    await tool("o");
    await numbers("선 굵기", double ? 0.88 : 0.77);
    if (double) await color("채움 색", "FFFFFF");
    else await color("선 색상", "565656");
    await stroke(u, v, u + (double ? 8.4 : 6.1), v);
    if (!double) {
      await button("구형 명암").click();
      await ctx.wait();
      await ctx.shot(id + "-beads");
    }
  }
  const labels = double
    ? [
        [23.9, 224, "A", 28],
        [87.1, 224, "B"],
        [153.6, 224, "O"],
        [154.7, 33.6, "*y*"],
        [342.8, 220.7, "*x*"],
        [145.2, 68.1, "2*d*", 27],
        [158.2, 133.3, "*d*"],
        [137.4, 284.4, "−*d*"],
        [124, 349.4, "−2*d*"],
        [239.7, 222.2, "*d*"],
        [302.2, 222.2, "2*d*"],
        [149.8, 405.8, "(가)", 30],
      ]
    : [
        [23.2, 132.6, "A", 28],
        [132.6, 52.1, "B"],
        [106.1, 163.4, "O"],
        [109.8, 21, "*y*"],
        [233.1, 159.7, "*x*"],
        [109.3, 52.1, "*d*", 27],
        [209.6, 162.6, "*d*"],
        [10.1, 162.5, "−*d*"],
        [94.8, 240.8, "−*d*"],
      ];
  await tool("t");
  await color("글자 색상", "000000");
  for (const args of labels) await write(...args);
  const marks = await finish();
  const circles = marks.filter((m) => m.type === "symbol").map((m) => m.encode.update);
  assert.equal(circles.length, double ? 4 : 3);
  assert.equal(circles[0].strokeDash.value.length, 2);
  assert(Math.abs(circles[0].size.value - 4 * r * r) < 10);
  if (!double) assert.equal(circles[2].fill.value.gradient, "radial");
  assert.equal(marks.filter((m) => m.type === "text").length, labels.length);
  assert.equal(marks.filter((m) => m.type === "drawingGuide").length, 4);
}
async function horizontalRig(ctx, second) {
  const {page, wait} = ctx;
  const id = "2024-CSAT-physics1-Q10-F0" + (second ? 2 : 1);
  const width = second ? 576 : 306;
  const {stroke, numbers, color, write, tool, clickAt, dimension, finish, button, label, point} = await board(
    ctx,
    id,
    width,
    279,
  );
  const top = 84.55,
    edge = second ? 207.65 : 53,
    end = second ? 563 : 306,
    axle = second ? 192.1 : 37.42,
    ay = 77.17;
  const xa = second ? 183.7 : 29,
    ya = second ? 131.05 : 172.06,
    xb = second ? 290.47 : 94.82,
    xc = second ? 506.45 : 187.99,
    y = 68.35;
  const select = async (title, x, y) => {
    await page
      .locator(".incline-tools")
      .getByRole("button", {name: title + " 놓기", exact: true})
      .click();
    if (x !== undefined) {
      await page.mouse.click(...point(x, y));
      await wait(185);
    }
  };
  await tool("k");
  await numbers("글자 크기", 27.5);
  await numbers("선 굵기", 1.6);
  await stroke(edge, top, end, top);
  await select("도르래");
  await stroke(edge, top, axle, ay);
  await numbers("반지름", 8.4);
  await numbers("지지대 굵기", 4.55);
  await numbers("선 굵기", 0.88);
  await select("매달기", xa, ya);
  await numbers("너비", 32.44);
  await numbers("높이", 32.44);
  await numbers("매단 거리", ya - ay - 16.22);
  await numbers("윤곽선 굵기", 0.97);
  await label("내부 글자", "A", 0, 1.16, 27.5);
  for (const x of [xb, xc]) {
    await select("물체", x, top);
    await numbers("너비", 32.44);
    await numbers("높이", 32.44);
    await numbers("윤곽선 굵기", 0.97);
    await label("내부 글자", x === xb ? "B" : "C", 0, 0.81, 27.5);
  }
  const on = async (name) => {
    await page.getByText(name, {exact: true}).locator("..").getByText("On", {exact: true}).click();
    await wait();
  };
  await on("힘·속도 화살표");
  await numbers("화살표 간격", 0);
  await numbers("화살표 길이", 36.75);
  await numbers("화살표 굵기", 1.85);
  await numbers("화살촉 크기", 13);
  await label("화살표 표기", "*F*", -1.78, -17.22, 26.8);
  await select("실", xa, ya);
  await page.mouse.click(...point(axle, ay));
  await page.mouse.click(...point(xb, y));
  await wait(190);
  await numbers("실 굵기", 0.86);
  {
    await select("실", xb, y);
    await page.mouse.click(...point(xc, y));
    await wait(190);
    await numbers("실 굵기", 0.86);
    if (second) {
      await ctx.click("실 자르기");
      await wait();
      const grip = ctx.h("R2 앞쪽 실 끝");
      await ctx.drag(grip, -22, 0);
      assert(Number(await page.getByRole("spinbutton", {name: "앞쪽 끝 위치", exact:true}).inputValue()) < 0.36);
      await numbers("앞쪽 끝 위치", 0);
      await numbers("뒤쪽 끝 위치", 0.902);
      await numbers("잘린 끝 휘어짐", -4);
      await ctx.shot("pulley-cut");
      for (const [key, x, y] of [
        ["A", 183.72, 172.08],
        ["B", 249.55, 84.5],
        ["B", 342.92, 84.5],
      ]) {
        await ctx.pick("편집할 부분", "bodies:" + key);
        await select("이전 위치", x, y);
        await numbers("선 길이", 4.32);
        await numbers("공백", 3.06);
      }
    }
  }
  await tool("l");
  await color("선 색상", "000000");
  await numbers("선 굵기", 1.25);
  await stroke(edge, top, edge, 231);
  if (!second) {
    await tool("Shift+l");
    await numbers("선 굵기", 1.83);
    await stroke(120, 42.2, 162.81, 42.2);
    await numbers("화살촉 크기", 13.65);
    await write(92.3, 29.65, "운동 방향", 24.4);
  } else {
    await tool("l");
    await numbers("선 굵기", 1.57);
    await stroke(0, top, 114.2, top);
    await tool("l");
    await numbers("선 굵기", 0.83);
    await stroke(xa, 147.27, xa, 155.89);
    await button("점선").click();
    await wait();
    await numbers("선 길이", 3.75);
    await numbers("공백", 3);
    for (const [x1, x2, t] of [
      [232.98, 274.45, "*d*"],
      [326.48, 490.41, "4*d*"],
    ]) {
      await tool("d");
      await numbers("선 굵기", 0.9);
      await numbers("글자 크기", 26.5);
      await stroke(x1, top, x2, top);
      await numbers("치수선 위치", 10.34);
      await numbers("연장 길이", 9.2);
      await numbers("화살촉 크기", 11.35);
      const text = page.getByRole("textbox", {name: "표기", exact: true}).first();
      await text.fill(t);
      await text.press("Tab");
      await wait();
      await ctx.click("표기 위치와 크기");
      await numbers("세로 이동", 18.19);
    }
    await write(268.53, 43.33, "정지", 24.31);
    await write(51.9, 108.96, "수평면");
    await write(500.2, 108.96, "수평면");
  }
  await write(second ? 357.09 : 203.25, 262.04, second ? "(나)" : "(가)", 30.7);
  const result = await finish();
  assert.equal(result[0].type, "inclineTrack");
  assert.equal(result[0].cords.length, 2);
  assert.equal(result[0].wheels.length, 1);
  assert.equal(result[0].bodies.length, second ? 6 : 3);
  for (const body of result[0].bodies) {
    assert.equal(body.width, 32.44);
    assert.equal(body.height ?? body.width, 32.44);
  }
}
async function earthSection(ctx, b) {
  const {page, wait, pick, click} = ctx;
  const id = "2023-CSAT-earth1-Q19-F0" + (b ? 2 : 1);
  const {stroke, numbers, tool, button, finish, label, point, color} = await board(ctx, id, 192, 258);
  const press = async (name) => {
    await button(name).click();
    await wait(140);
  };
  const x = b ? 11.25 : 9.67,
    r = b ? 182.04 : 179.7,
    start = b ? 150.3 : 125.5,
    end = b ? 188 : 161;
  await tool("Shift+b");
  await numbers("글자 크기", 22.45);
  await numbers("선 굵기", 1.5);
  await stroke(x, 12.25, r, 248.75);
  await press("경계 넣기");
  await stroke(92, 46.52, 92, 46.52);
  await press("경계 넣기");
  await stroke(x + 1, start + (end - start) / (r - x), r - 1, end - (end - start) / (r - x));
  await numbers("경계선 굵기", 1.06);
  await press("굴곡점 넣기");
  await page.keyboard.down("Alt");
  for (const [u, v] of b
    ? [
        [19, 154],
        [29, 162],
        [37, 165],
        [55, 160],
        [70, 159],
        [76, 150],
        [86, 145],
        [99, 147],
        [112, 150],
        [124, 149],
        [133, 151],
        [144, 149],
        [154, 155],
        [162, 157],
        [169, 165],
        [174, 178],
      ]
    : [
        [21, 128],
        [33, 134],
        [42, 137],
        [55, 137],
        [60, 142],
        [63, 151],
        [75, 152],
        [86, 144],
        [99, 149],
        [106, 148],
        [111, 144],
        [127, 146],
        [133, 153],
        [139, 158],
        [144, 170],
        [152, 170],
        [156, 173],
        [165, 169],
        [172, 164],
        [176, 166],
      ])
    await stroke(u, v, u, v);
  await page.keyboard.up("Alt");
  await page.mouse.click(...point(87, 100), {button: "right"});
  await wait();
  async function bed(index, rock, text, offset, w, props) {
    await pick("편집 대상", "beds:B" + index);
    await press(rock);
    if (index === 2) await color("지층 색", "BEBEBE");
    await press("지층 이름 표시");
    await label("지층 표기", text, offset[0], offset[1], offset[2]);
    await click("지층 표기 배치");
    if (index !== 2) await pick("서체", "kice:serif");
    await numbers("흰 테두리", w);
    await click("지층 표기 배치");
    await press("캔버스에서 무늬 조절");
    for (const [name, v] of Object.entries(props)) await numbers(name, v);
    await press("무늬 편집 완료");
  }
  await bed(1, "석회암", "석회암", [b ? -1.1 : 0.3, -0.15, 24.5], 7.5, {
    "세로 간격": b ? 7.19 : 8,
    "가로 간격": b ? 14.27 : 15.94,
    "세로 시작 위치": b ? -2.23 : -3.88,
    "가로 시작 위치": b ? 3.9 : 4.54,
    "선 굵기": 1.14,
  });
  await bed(2, "셰일", "셰일", [b ? -1.35 : 0, b ? -4.3 : -3.85, 22.65], 6.5, {
    간격: b ? 6.48 : 6.48,
    "시작 위치": b ? -0.62 : -1,
    "선 굵기": b ? 1.36 : 1.16,
  });
  await bed(3, "화강암", b ? "화강암 B" : "화강암 A", [b ? 1.5 : 1, b ? 9.8 : 10.7, 24.85], 7.5, {
    "세로 간격": b ? 12.04 : 12.06,
    "가로 간격": 18.225,
    "세로 시작 위치": b ? -4.9 : 6.57,
    "가로 시작 위치": b ? -4.55 : -4.05,
    "선 굵기": 0.91,
    "기호 길이": 6.67,
  });
  await pick("편집 대상", b ? "beds:B3" : "beds:B2");
  await press("암편 놓기");
  await page.keyboard.down("Alt");
  for (const [a, c, d, e] of b
    ? [
        [17, 142, 29, 156],
        [27, 153, 46, 163],
        [50, 149, 65, 163],
        [70, 137, 86, 153],
        [96, 131, 121, 148],
        [123, 136, 147, 151],
        [148, 138, 172, 157],
        [167, 154, 182, 177],
      ]
    : [
        [19, 136, 52, 162],
        [68, 148, 99, 169],
        [112, 154, 137, 179],
        [154, 173, 179, 199],
      ])
    await stroke(a, c, d, e);
  await page.keyboard.up("Alt");
  await page.mouse.click(...point(80, 100), {button: "right"});
  await wait();
  const angles = b ? [32, 6, 26, 43, -22, -21, -28, -66] : [-18, 20, -41, -32];
  for (const [j, a] of angles.entries()) {
    await pick("편집 대상", "fragments:F" + (j + 1));
    await numbers("회전 각도", a);
    await numbers("테두리 굵기", 1.02);
  }
  const [doc] = await finish();
  assert.equal(doc.type, "strata");
  assert.equal(doc.beds.length, 3);
  assert.equal(doc.beds[1].bottom.points.length, b ? 16 : 20);
  assert.ok(doc.fragments.every((f) => f.source === (b ? "B3" : "B2")));
}
export default {
  async strataFromBlank(ctx) {
    await earthSection(ctx, false);
  },
  async clastsFromBlank(ctx) {
    await earthSection(ctx, true);
  },
  async arcFromBlank(ctx) {
    const {page, wait, pick, json, shot} = ctx;
    const {stroke, numbers, color, tool, option, clickAt, finish, button, point} = await board(
      ctx,
      "2025-JUN-physics1-Q02-F01",
      312,
      273,
    );
    const press = async (name) => {
      await button(name).click();
      await wait(145);
    };
    const trace = async (a, b, c, d) => {
      await press("경로 놓기");
      await press("원호 경로로 이어 그리기");
      await page.mouse.move(...point(a, b));
      await page.mouse.down();
      await page.keyboard.down("Control");
      await page.mouse.move(...point(c, d), {steps: 8});
      await page.mouse.up();
      await page.keyboard.up("Control");
      await wait(200);
    };
    const onPath = async (x, y) => {
      await press("빈 원 놓기");
      await clickAt(x, y);
      await wait();
    };
    await tool("l");
    await color("선 색상", "000000");
    await tool("Shift+k");
    await numbers("선 굵기", 2.19);
    await numbers("글자 크기", 26.65);
    await stroke(16.25, 43.78, 201.94, 43.78);
    await pick("경로 모양", "straight");
    await option("선 모양", "실선");
    await onPath(16.24, 43.78);
    await numbers("반지름", 5.04);
    await numbers("윤곽선 굵기", 1.25);
    for (const x of [97.36, 162.35, 201.95]) await onPath(x, 43.78);
    await trace(201.94, 43.78, 201.94, 157.74);
    await press("반원");
    await numbers("경로 굵기", 2.18);
    await pick("간격 기준", "distance");
    await numbers("거리 구간 수", 6);
    await pick("표시 모양", "outline");
    await press("6등분 위치 추가");
    const before = (await json()).marks[0];
    assert.equal(before.points.length, 10);
    assert.equal(before.arcs[1].sweep, -180);
    assert.deepEqual(before.arcs[1].start, before.arcs[0].end);
    await trace(201.94, 157.74, 97.1, 262.6);
    await numbers("중심각 (°)", 69.43);
    await numbers("경로 굵기", 2.15);
    for (const [x, y] of [
      [169.73, 166.32],
      [137.75, 189.25],
      [101.88, 246.33],
    ])
      await onPath(x, y);
    await numbers("반지름", 5.06);
    await press("같은 모양 13개에 스타일 적용");
    await shot("arc-from-blank");
    for (const [l, r, y] of [
      [279.82, 301.11, 43.8],
      [279.82, 301.11, 157.6],
      [55.15, 76.89, 157.74],
      [55.15, 76.89, 246.39],
      [203.3, 281.8, 43.78],
      [77.07, 280.5, 157.74],
      [76.84, 101.2, 246.39],
    ]) {
      await tool("l");
      await numbers("선 굵기", l === 76.84 ? 0.87 : l === 203.3 ? 0.89 : l === 77.07 ? 0.92 : 0.81);
      await stroke(l, y, r, y);
      if (r === 281.8 || r === 280.5 || r === 101.2) {
        await press("점선");
        await numbers("선 길이", 4.54);
        await numbers("공백", 3.08);
      }
    }
    for (const [x, y, r, end, label, size, dy, gap] of [
      [16.38, 43.72, 201.66, 43.72, "I", 28.706, -1, 17],
      [290.48, 43.8, 290.48, 157.6, "II", 26.51, -1, 29],
      [65.91, 157.74, 65.91, 246.39, "III", 24.389, -2, 32],
    ]) {
      await tool("d");
      await numbers("선 굵기", label === "I" ? 0.91 : 0.94);
      await numbers("글자 크기", size);
      await stroke(x, y, r, end);
      if (label === "I") {
        await numbers("치수선 위치", -19.37);
        await numbers("연장 길이", 10.3);
      } else await press("두 점 사이");
      const el = page.getByRole("textbox", {name: "표기", exact: true}).first();
      await el.fill(label);
      await el.press("Tab");
      await wait();
      await press("표기 가운데");
      await numbers("비울 길이", gap);
      await numbers("화살촉 크기", label === "I" ? 11.46 : 10.86);
      const summary = page.getByText("표기 위치와 크기", {exact: true}).last();
      if (!(await summary.locator("..").evaluate((el) => el.open))) await summary.click();
      await numbers("세로 이동", dy);
      if (label === "I") await numbers("가로 이동", 2);
    }
    for (const [x, y, r, e, w, head, bend] of [
      [26.01, 53.44, 63.38, 53.44, 1.23, 11.78, 0],
      [229.42, 64.16, 243.29, 92.15, 1.2, 10.52, -3.12],
      [158.9, 186.18, 135.16, 212.44, 1.14, 11.64, 2.13],
    ]) {
      await tool(bend ? "Shift+a" : "Shift+l");
      await numbers("선 굵기", w);
      await stroke(x, y, r, e);
      await numbers("화살촉 크기", head);
      if (bend) await numbers("휘어짐", bend);
    }
    const row = page.locator('[data-layer-id="0"] .name');
    await row.click({button: "right"});
    await page.getByRole("menuitem", {name: /맨 앞으로/}).click();
    await wait();
    const result = await finish();
    assert.equal(result.at(-1).points.length, 13);
    assert(result.at(-1).points.every((p) => p.radius === 5.06 && p.strokeWidth === 1.25));
    assert.deepEqual(
      result.at(-1).arcs.map((a) => a.mode),
      ["straight", "circular", "circular"],
    );
  },
  async trajectoryFromBlank(ctx) {
    const {page, wait} = ctx;
    const {tool, numbers, color, stroke, point, button, label, write, finish} = await board(
      ctx,
      "2023-SEP-physics2-Q05-F01",
      375,
      240,
    );
    for (const [x, y, r, b, w] of [
      [14.73, 115.73, 94.25, 115.73, 1.67],
      [93.43, 115.68, 93.43, 194.15, 1.63],
      [92.58, 194.15, 362.03, 194.15, 1.8],
      [14.73, 194.15, 92.58, 194.15, 0.95],
    ]) {
      await tool("l");
      await color("선 색상", "000000");
      await numbers("선 굵기", w);
      await stroke(x, y, r, b);
    }
    await button("점선").click();
    await wait();
    await numbers("선 길이", 3.5);
    await numbers("공백", 3.2);
    await tool("d");
    await numbers("선 굵기", 0.94);
    await numbers("글자 크기", 28.447);
    await stroke(53.92, 115.83, 53.92, 194.15);
    await button("두 점 사이").click();
    await numbers("화살촉 크기", 10.74);

    const text = page.getByRole("textbox", {name: "표기", exact: true}).first();
    await text.fill("*h*");
    await text.press("Tab");
    await wait();
    await button("표기 가운데").click();
    await numbers("비울 길이", 25.3);
    await tool("Shift+k");
    await numbers("선 굵기", 1.14);
    await numbers("글자 크기", 26.65);
    await stroke(88.22, 106.23, 333.55, 184.86);
    await numbers("중간 높이", 82.53);
    const detail = async (name) => page.getByText(name, {exact: true}).last().click();
    await detail("점선 간격");
    await numbers("선 길이", 3.83);
    await numbers("간격", 3.15);
    for (const [i, x, y, len, off, weight, tx, ty, fs] of [
      [1, 88.22, 106.23, 34.36, 3.46, 2.47, -11.3, -18.6, 28.782],
      [2, 182.11, 58.39, 34.22, 4, 2.28, 2.35, -21.6, 28.249],
      [3, 333.55, 184.86, 33.92, 4.64, 2.46, -13.93, -6.74, 26.383],
    ]) {
      await button(i === 3 ? "빈 원 놓기" : "점선 원 놓기").click();
      await page.mouse.move(...point(x, y));
      await page.mouse.click(...point(x, y));
      await wait();
      await numbers("반지름", i === 3 ? 8.61 : 8.77);
      await numbers("윤곽선 굵기", i === 3 ? 1.08 : 0.92);
      if (i !== 3) {
        await detail("윤곽선 점선 간격");
        await numbers("윤곽선 길이", 3.24);
        await numbers("윤곽선 공백", 2.78);
      }
      await button("속도 추가").click();
      await wait();
      await numbers("화살표 길이", len);
      await numbers("물체와 간격", off);
      await numbers("화살표 굵기", weight);
      await detail("화살촉");
      await numbers("화살촉 길이", 12.7);
      await numbers("화살촉 너비", 9.33);
      await label("속도 표기", "*v*_" + i, tx, ty, fs);
    }
    await write(92.72, 216.46, "수평면", 24.686);
    const result = await finish();
    const arc = result.find((m) => m.type === "trajectory");
    assert.deepEqual(
      arc.points.map((p) => p.at),
      [0, "peak", 1],
    );
    assert(arc.points.every((p) => p.vector?.label?.text));
  },
  async rulerFromBlank(ctx) {
    const {page, wait, shot} = ctx;
    const {tool, numbers, clickAt, button, stroke, finish, label} = await board(
      ctx,
      "2027-CSAT-chem1-Q06-F01",
      666,
      132,
    );
    await tool("n");
    await numbers("글자 크기", 26.8);
    await numbers("선 굵기", 2.06);
    await stroke(19.27, 42.55, 656, 42.55);
    await numbers("화살촉 크기", 18.65);
    await numbers("시작선 길이", 26.7);
    await label("시작값 표기", "{value}", 0, 27.3, 28.8);
    await label("축 제목", "구성 원소의\n전기 음성도 차", -77.5, 50.86, 24.72);
    await button("점 놓기").click();
    await selectChoice(page.locator(".ruler-ink").getByLabel("점 이름"), "korean");
    for (const x of [146.18, 304.45, 462.73]) {
      await clickAt(x, 42.62);
      await wait(170);
    }
    await shot("ruler-marks");
    await tool("Enter");
    await wait(175);
    const [line] = await finish();
    assert.equal(line.type, "numberLine");
    assert.deepEqual(
      line.points.map((q) => q.label.text),
      ["(가)", "(나)", "(다)"],
    );
  },
  async scatterFromBlank(ctx) {
    const id = "2024-CSAT-chem1-Q15-F01";
    const {tool, clickAt, button, point, numbers, stroke, finish} = await board(ctx, id, 555, 375);
    const {page, wait, h, drag} = ctx;
    await tool("g");
    for (const name of ["눈금과 숫자", "축 제목", "원점 표기"]) await page.getByRole("checkbox", {name}).click();
    await numbers("글자 크기", 26.7);
    await numbers("선 굵기", 1.08);
    await stroke(145.14, 27.5, 527.9, 284.18);
    await button("점 찍기").click();
    const names = page.locator(".plot-ink [data-select-trigger]");
    const query = page.locator("[data-select-popup]").getByRole("searchbox");
    await names.click();
    await query.press("Escape");
    await names.click();
    await query.fill("letters");
    await query.press("Enter");
    assert.equal(await names.getAttribute("data-value"), "letters");
    await button("X축 투영선").click();
    await button("Y축 투영선").click();
    for (const p of [
      [481, 154.1],
      [357, 74.75],
      [351, 89.45],
      [182, 254.95],
    ])
      await clickAt(...p);
    await tool("Enter");
    await wait(180);
    await numbers("점 반지름", 4.42);
    const z = point(1, 1)[0] - point(0, 0)[0];
    await drag(h("S1 3번 표기", ".part-outline"), -29.5 * z, 2.5 * z);
    await drag(h("S1 2번 표기", ".part-outline"), 1.7 * z, -0.45 * z);
    await drag(h("S1 4번 표기", ".part-outline"), 0.4 * z, -0.5 * z);
    await ctx.shot("chem-scatter");
    const edit = page.getByRole("textbox", {name: "라벨 편집"});
    for (const [x, y, text, size] of [
      [511.25, 303.95, "*E*_2", 29.1],
      [336, 346.6, "(가)", 33.1],
    ]) {
      await tool("m");
      await numbers("글자 크기", size);
      await clickAt(x, y);
      await edit.fill(text);
      await edit.press("Enter");
      await wait(160);
    }
    await button("텍스트와 수식 도구").click();
    await page.getByRole("menuitem", {name: "텍스트 상자"}).click();
    await numbers("글자 크기", 29.6);
    await numbers("선 굵기", 0.85);
    await stroke(8.8, 30, 133.55, 72.2);
    await edit.fill("㉠");
    await edit.press("Enter");
    await wait(195);
    const [m] = await finish();
    assert.deepEqual(
      m.series[0].knots.map((k) => k.label.text),
      ["A", "B", "C", "D"],
    );
    assert(m.series[0].knots.every((k) => k.xGuide && k.yGuide));
  },
  async pulleyA(ctx) {
    await horizontalRig(ctx, false);
  },
  async pulleyB(ctx) {
    await horizontalRig(ctx, true);
  },
  async springLoad(ctx) {
    const {tool, numbers, stroke, write, place, option, label, finish} = await board(
      ctx,
      "2027-JUN-physics1-Q10-F01",
      324,
      384,
    );
    const {pick, wait, page} = ctx;
    await place("ceiling", 141, 24);
    await pick("편집할 부분", "scene");
    await numbers("위치 X", 141.315);
    await numbers("위치 Y", 23.61);
    await numbers("기본 선 굵기", 1.08);
    await numbers("기본 글자 크기", 26.7);
    await pick("편집할 부분", "units:ceiling1");
    await numbers("너비", 258.6);
    await numbers("높이", 15.1);
    await numbers("선 굵기", 1.12);
    await place("pulley", 141, 60);
    await numbers("매단 거리", 0);
    await numbers("걸이에서 X", 0.035);
    await numbers("바퀴 지름", 69.2);
    await numbers("높이", 71.66);
    await numbers("선 굵기", 0.93);
    const coupled = page.getByText("양쪽 실 길이 연동", {exact: true}).locator("..");
    await coupled.getByText("Off", {exact: true}).click();
    await wait();
    await place("load", 107, 214);
    await numbers("매단 거리", 134.16);
    await numbers("걸이에서 X", 0.86);
    await numbers("너비", 50.62);
    await numbers("높이", 37.57);
    await numbers("연결선 굵기", 1);
    await label("장치 표기", "3*m*", 0, 0.28, 27.57);
    await label("설명", "A", -40.14, -17.41, 27.68);
    await label("연결 표기", "실", -15.44, -10.73, 23.32);
    await place("load", 175.5, 129.5);
    await numbers("매단 거리", 48.19);
    await numbers("걸이에서 X", -0.72);
    await numbers("너비", 50.62);
    await numbers("높이", 37.56);
    await numbers("연결선 굵기", 1);
    await label("장치 표기", "*m*_B", 0, 0.28, 27.65);
    await label("설명", "B", 40.1, -17.61, 27.69);
    await numbers("선 굵기", 1.09);
    await place("load", 175.5, 278);
    await option("매단 방식", "용수철");
    await numbers("매단 거리", 111.64);
    await numbers("너비", 50.62);
    await numbers("높이", 37.56);
    await numbers("코일 반지름", 12.47);
    await numbers("감은 수", 8);
    await numbers("연결선 굵기", 1.22);
    await label("장치 표기", "*m*_C", 0, 0.28, 27.65);
    await label("설명", "C", 40.2, -18, 27.6);
    await label("연결 표기", "S", -24.9, 4.71, 27.71);
    await pick("편집할 부분", "units:pulley1");
    await coupled.getByText("On", {exact: true}).click();
    await wait();
    await place("floor", 141, 296);
    await numbers("위치 X", 0);
    await numbers("위치 Y", 299.78);
    await numbers("너비", 258.65);
    await numbers("높이", 27.75);
    await numbers("선 굵기", 1.37);
    await pick("바탕색", "#e4e4e4");
    await label("장치 표기", "수평면", 91.15, 14.44, 23.56);
    await page.locator(".file-tabs").getByText("레이어", {exact: true}).click();
    for (const y of [170.5, 184.5]) {
      await tool("l");
      await numbers("선 굵기", 1.05);
      const dd = page.getByRole("checkbox", {name: "점선", exact: true});
      if ((await dd.getAttribute("aria-checked")) !== "true") await dd.click();
      await stroke(191.5, y, 230, y);
    }
    for (const [a, b] of [
      [151.6, 170],
      [203.6, 185],
    ]) {
      await tool("Shift+l");
      await numbers("선 굵기", 1.35);
      await stroke(210.4, a, 210.4, b);
      await numbers("화살촉 크기", 10.65);
    }
    await write(240, 181, "*d*", 27);
    await write(141.6, 365, "(가)", 29.4);
    await wait();
    const result = await finish();
    assert.equal(result[0].units.length, 6);
    assert.equal(result[0].units[4].hang.kind, "spring");
    assert.equal(result[0].units[4].support, result[0].units[3].id);
  },

  async support(ctx) {
    const {tool, numbers, write, color, button, stroke, finish, clickAt, dimension} = await board(
      ctx,
      "2024-JUN-physics2-Q16-F01",
      363,
      267,
    );
    await tool("o");
    await color("선 색상", "000000");
    await color("채움 색", "E5E5E5");
    await numbers("선 굵기", 1);
    await stroke(117.3, 118, 224.7, 118);
    await tool("r");
    await color("채움 색", "CCCCCC");
    await stroke(197.7, 190.3, 353, 226.2);
    await tool("l");
    await stroke(10, 226.2, 353, 226.2);
    await tool("l");
    await stroke(117.3, 118, 117.3, 226.2);
    await tool("p");
    await clickAt(117.3, 134.4);
    await clickAt(133.5, 134.4);
    await clickAt(133.5, 118);
    await tool("Enter");
    await ctx.wait();
    await tool("l");
    await stroke(117.3, 118, 224.7, 118);
    await button("점선").click();
    await ctx.wait();
    await numbers("선 길이", 4.6);
    await numbers("공백", 3.1);
    for (const segment of [
      [117.3, 118, 98.3, 158.5],
      [98.3, 183.3, 117.3, 226.2],
    ]) {
      await button("선과 측정 도구").click();
      await ctx.page.getByRole("menuitem", {name: /점선/}).click();
      await stroke(...segment);
      await numbers("휘어짐", 3.1);
      await numbers("선 길이", 3.2);
      await numbers("공백", 3);
      await numbers("굵기", 1);
    }
    await tool("o");
    await color("채움 색", "000000");
    await stroke(117.3, 118, 121.2, 118);
    await tool("l");
    await numbers("선 굵기", 1.5);
    await stroke(224.7, 118, 277, 118);
    await tool("Shift+l");
    await numbers("선 굵기", 4.5);
    await stroke(274.1, 118, 310.5, 118);
    await numbers("화살촉 크기", 18.2);
    await write(60.4, 77.2, "*m*", 28);
    await write(97, 113.5, "O");
    await write(310.8, 127.5, "*F*");
    await write(82.5, 178.3, "3*d*", 27);
    await tool("d");
    await numbers("선 굵기", 1.05);
    await dimension(235.7, 190.3, 235.7, 226.2, 0, 13, 0, "*d*", 10.7);
    await write(14.5, 251.4, "수평면", 24);
    await write(282.9, 216.6, "받침대");
    const marks = await finish();
    assert.equal(marks.length, 18);
    assert.equal(marks.filter((m) => m.guides?.[0]?.bend === 3.1).length, 2);
  },
  async circular(ctx) {
    await circularMotion(ctx, false);
  },
  async concentric(ctx) {
    await circularMotion(ctx, true);
  },

  async equilibrium(ctx) {
    const {tool, numbers, color, clickAt, stroke, dimension, write, finish} = await board(
      ctx,
      "2024-CSAT-physics2-Q19-F01",
      441,
      378,
    );
    await tool("p");
    await color("선 색상", "000000");
    await numbers("선 굵기", 1.45);
    for (const [left, right, top] of [
      [36.8, 389, 10],
      [48.6, 377, 22.2],
    ]) {
      for (const [x, y] of [
        [left, 296.8],
        [left, top],
        [right, top],
        [right, 296.8],
      ])
        await clickAt(x, y);
      assert.equal(await ctx.page.locator(".pen-preview circle").count(), 4);
      await tool("Enter");
      await ctx.wait(160);
      if (top === 10) await tool("p");
    }
    await tool("r");
    await color("채움 색", "E5E5E5");
    await numbers("선 굵기", 1.3);
    await stroke(144.5, 92, 279.7, 227.5);
    for (const p of [
      [11.5, 296.8, 414.5, 296.8],
      [48.6, 92, 144.5, 92],
      [178.8, 22.2, 178.8, 92],
      [279.7, 126.3, 377, 126.3],
    ]) {
      await tool("l");
      await stroke(...p);
    }
    for (const pts of [
      [
        [178.8, 83.5],
        [187.4, 83.5],
        [187.4, 92],
      ],
      [
        [135.9, 92],
        [135.9, 100.8],
        [144.5, 100.8],
      ],
      [
        [279.7, 117.9],
        [288.1, 117.9],
        [288.1, 126.3],
      ],
    ]) {
      await tool("p");
      await numbers("선 굵기", 0.95);
      for (const p of pts) await clickAt(...p);
      await tool("Enter");
      await ctx.wait(160);
    }
    await write(185.1, 60.2, "a", 28);
    await write(90, 83.8, "b");
    await write(323, 119.4, "c");
    await tool("d");
    await numbers("선 굵기", 0.85);
    await numbers("글자 크기", 26);
    await tool("v");
    await dimension(144.5, 92, 144.5, 227.5, -12.5, -18, 0, "4*l*");
    await dimension(279.7, 126.3, 279.7, 227.5, 8.5, 18, -4, "3*l*");
    await dimension(144.5, 227.5, 279.7, 227.5, 8.1, 0, 16, "4*l*");
    await dimension(144.5, 92, 178.8, 92, -8.5, 0, -20, "*l*");
    await write(312.3, 322.2, "수평면", 24);
    await write(187.3, 360.4, "(가)", 30);
    const marks = await finish();
    assert.equal(marks.length, 19);
    assert.equal(marks.filter((m) => m.type === "contourDrawing").length, 5);
    assert.deepEqual(
      marks.filter((m) => m.type === "drawingGuide").map((m) => m.guides[0].label),
      ["4*l*", "3*l*", "4*l*", "*l*"],
    );
  },
};
