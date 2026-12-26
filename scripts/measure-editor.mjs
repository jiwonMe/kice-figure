// Run after editor:build. Use EDITOR_BUILD for a second checkout or a saved
// build, STEPS for the number of frames, BURST for input samples per frame,
// and DPR for device scale. --check enforces the interactive frame budget.
// --strict also fails for individual frames outside a 60 Hz refresh interval.
import assert from "node:assert/strict";
import path from "node:path";
import {dots, grid, loadBoard, motionImage, primitive, second, selectPair, shape, stampRegion} from "./editor-cases/edit-motion.mjs";
import {selectChoice} from "./editor-cases/select.mjs";
import {launchEditorBrowser, serveEditor} from "./editor-cases/static-files.mjs";

const directory = path.resolve(process.env.EDITOR_BUILD || "dist/editor");
const steps = Number(process.env.STEPS || 120);
const burst = Number(process.env.BURST || 4);
const dpr = Number(process.env.DPR || 1);
const budget = 17.2;
const strict = process.argv.includes("--strict");
const check = strict || process.argv.includes("--check");
const largeImage = process.argv.includes("--large-image");
assert(Number.isInteger(steps) && steps >= 10 && Number.isInteger(burst) && burst >= 1 && Number.isFinite(dpr) && dpr > 0);
const line = primitive("rule", {x: 100, y: 70, x2: 265, y2: 146, stroke: "#232323", strokeWidth: 3});
const arrow = {type: "drawingGuide", x: 100, y: 70, strokeWidth: 1.6,
  guides: [{kind: "arrow", from: {x: 0, y: 0}, to: {x: 165, y: 76}}]};
const cases = {
  dense: {marks: [shape, ...dots]},
  snapping: {marks: [shape, ...grid], snap: true},
  largeResize: {marks: [shape, ...grid], grip: "오른쪽 아래 크기"},
  groupMove: {marks: [shape, ...dots], selectAll: true},
  groupSize: {marks: [shape, ...dots], selectAll: true, grip: "선택 영역 오른쪽 아래 크기"},
  allMove: {marks: [shape, ...grid], selectAll: true},
  allSize: {marks: [shape, ...grid], selectAll: true, grip: "선택 영역 오른쪽 아래 크기"},
  marquee: {marks: [shape, ...grid], marquee: true},
  copy: {marks: [shape, ...grid], selectAll: true, copy: true},
  resize: {marks: [shape, ...dots], grip: "오른쪽 아래 크기"},
  property: {marks: [shape, ...dots], property: true},
  bigField: {marks: [shape, ...grid], property: true},
  batch: {marks: [shape, second, ...dots], property: true, batch: true},
  paper: {marks: [shape, ...dots], property: true, paper: true},
  line: {marks: [line, ...dots], grip: "선 끝점"},
  guide: {marks: [arrow, ...dots], grip: "보조선 1 끝점"},
  image: {photo: true},
  bigImage: {photo: true, marks: grid},
  photoSize: {photo: true, grip: "삽화 크기"},
  caption: {ink: true},
  inkZoom: {ink: true, wheel: true},
  zoom: {marks: [shape, ...dots], wheel: true},
  math: {math: true},
  world: {map: "세계 지도"},
  korea: {map: "한국 지도"},
  worldZoom: {map: "세계 지도", wheel: true},
  koreaZoom: {map: "한국 지도", wheel: true},
  worldPins: {map: "세계 지도", pins: true, wheel: true},
  worldLabel: {map: "세계 지도", label: true, wheel: true},
  koreaLabel: {map: "한국 지도", label: true, wheel: true},
  globe: {map: "세계 지도", globe: true},
};
const point = '.mc-direct [data-mid="P"][data-part="point"]';
const numeric = '.right .numeric-field[data-property-name="너비"] .num-handle';
const caption = '.ink-board [data-note="0"] [data-type="caption"] text';
let photo;
async function setup(page, test) {
  await page.goto("http://figure.test/" + (test.math ? "?math=mathCrossing" : "?new"));
  await page.locator(".insert-trigger").waitFor();
  if (test.photo || (largeImage && test.ink)) {
    photo ??= motionImage(largeImage);
    await loadBoard(page, [photo, ...(test.marks ?? [])]);
  } else if (test.marks) await loadBoard(page, test.marks);
  if (test.ink) {
    if (largeImage) {
      await page.locator(".drawing image").first().dblclick({position: {x: 80, y: 75}});
    } else {
      await page.locator(".start-drawing").getByText("삽화·주석", {exact: true}).click();
      await page.locator(".art-studio").getByRole("button", {name: "해안 침식 지형", exact: true}).first().click();
    }
    await page.locator(caption).first().waitFor();
  }
  if (test.map) {
    await page.getByRole("button", {name: test.map, exact: true}).first().click();
    await page.locator(".ms-sheet").waitFor();
    const studio = page.locator(".map-studio");
    if (test.label) await stampRegion(studio, test.map);
    if (test.globe)
      await selectChoice(studio.getByLabel("세계 지도 범위", {exact: true}), {label: "북극 중심"});
    if (test.pins) {
      await studio.getByRole("button", {name: "경로 그리기", exact: true}).first().click();
      const b = await studio.locator(".ms-sheet").boundingBox();
      for (const part of [0.38, 0.64]) await page.mouse.click(b.x + b.width * part, b.y + b.height * 0.52);
      await page.keyboard.press("Escape");
      await studio.locator("[data-map-layer] text").filter({hasText: /^A$/}).first().waitFor();
    }
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const b = await page.locator(test.map ? ".ms-sheet" : test.ink ? ".ink-board" : ".drawing > svg").boundingBox();
  if (test.marquee) return {x: b.x + 23, y: b.y + 25, marquee: {x: b.width * 0.8, y: b.height * 0.84}};
  const x = b.x + b.width * (test.map ? 0.45 : test.photo ? 0.15 : 0.275);
  const y = b.y + b.height * (test.map ? 0.5 : test.photo ? 0.25 : 0.3);
  if (test.selectAll) {
    await page.mouse.click(x, y);
    await page.keyboard.press("ControlOrMeta+a");
    await page.locator(".multi-inspector").waitFor();
  } else if (test.batch) await selectPair(page, b);
  else if (test.property && !test.paper) await page.mouse.click(x, y);
  if (test.wheel || (!test.grip && !test.math && !test.ink && !test.property)) return {x, y};
  const grip = page.locator(test.math ? point : test.ink ? caption : test.property ? numeric :
    `.gizmo [aria-label="${test.grip}"]`).first();
  if (!(await grip.count()) && !test.math && !test.ink) await page.mouse.click(b.x + b.width * 0.304, b.y + b.height * 0.27);
  return grip.evaluate(el => {
    const r = (el.querySelector(".handle-target,.mc-hit-point") ?? el).getBoundingClientRect();
    return {x: r.x + r.width / 2, y: r.y + r.height / 2};
  });
}

// A fast rAF callback is meaningless if the drawing never advances. Read
// the actual rendered bounds, camera, or math handle after each sample.
async function sample({x, y, map, math, wheel, property, paper, ink, direction, steps, burst, budget, point, numeric, caption, snap, marquee, copy}) {
  const target = document.querySelector(map ? ".ms-sheet" : math ? ".mc-direct .mc-surface" :
    property ? numeric : ink ? ".ink-board" : ".stage");
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const key = () => {
    if (map) {
      const layer = document.querySelector("[data-map-layer]");
      return layer.querySelector("[data-map-camera]")?.style.transform ||
        layer.querySelector("g[transform]")?.getAttribute("transform") ||
        layer.querySelector("path")?.getAttribute("d")?.slice(0, 45);
    }
    if (math) return document.querySelector(point).getAttribute("transform");
    if (paper) return document.querySelector(".paper-handles > rect")?.getAttribute("width") ??
      document.querySelector(".drawing > svg").getAttribute("viewBox");
    if (wheel) return ink ? target.querySelector("g").getAttribute("transform") : document.querySelector(".board").style.width;
    if (ink) {
      const label = document.querySelector(caption);
      const p = label.getStartPositionOfChar(0).matrixTransform(label.getScreenCTM());
      return [p.x, p.y].map(n => n.toFixed(2)).join("/");
    }
    const selector = marquee ? ".gizmo .marquee" : copy ? "[data-copy-preview]" : '.drawing [data-layer="0"]';
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    if (!rect) return "";
    return [rect.x, rect.y, rect.width, rect.height].map(n => n.toFixed(2)).join("/");
  };
  const times = [], changes = [];
  let previous = key(), initial = document.querySelector(".drawing > svg");
  let swaps = 0, longestGap = 0, xx = x, yy = y;
  let last = await nextFrame();
  const start = last;
  const inputStart = performance.now();
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < burst; j++) {
      const k = i + (j + 1) / burst;
      xx = x + (property ? 126 - 2 * Math.abs(k % 120 - 60) : direction * (8 + k * 0.36 + 34 * Math.sin(k * 0.12)));
      yy = y + direction * (11 + 21 * Math.cos(k * 0.105));
      if (marquee) {
        xx += marquee.x;
        yy += marquee.y;
      }
      const options = {bubbles: true, cancelable: true};
      if (wheel) {
        // Reverse every 30 frames so a long run never sticks at the zoom limit.
        target.dispatchEvent(new WheelEvent("wheel", {
          ...options, clientX: x, clientY: y, deltaY: (i % 60 < 30 ? -9 : 9) / burst,
        }));
      } else {
        // In the alignment test only X is in range, so Y still moves on
        // every frame. Other tests disable deliberate snapping holds.
        target.dispatchEvent(new PointerEvent("pointermove", {
          ...options, pointerType: "mouse", pointerId: 1, isPrimary: true, buttons: map ? 4 : 1,
          ctrlKey: !map && !snap && !marquee, altKey: copy, clientX: xx, clientY: yy,
        }));
      }
    }
    const now = await nextFrame();
    times.push(now - last);
    last = now;
    const svg = document.querySelector(".drawing > svg");
    if (svg !== initial) swaps++;
    initial = svg;
    const current = key();
    if (current !== previous) {
      // rAF supplies the frame's timeline timestamp. A busy browser can call
      // us much later, so also time when the new bounds are observable.
      const observed = performance.now();
      if (changes.length) longestGap = Math.max(longestGap, observed - changes.at(-1));
      changes.push(observed);
    }
    previous = current;
  }
  const end = performance.now();
  const seconds = (last - start) / 1000;
  const updates = changes.length;
  // Find the least active complete second, including the initial delay.
  // The count in (t, t+1000] can only decrease as t crosses a change.
  let minUpdatesInSecond = null, left = 0, right = 0;
  for (const t of [inputStart, ...changes]) {
    if (t + 1000 > end) break;
    while (left < updates && changes[left] <= t) left++;
    while (right < updates && changes[right] <= t + 1000) right++;
    minUpdatesInSecond = Math.min(minUpdatesInSecond ?? updates, right - left);
  }
  const round = n => Number(n.toFixed(2));
  times.sort((a, b) => a - b);
  if (!wheel) {
    // A smooth drag can still freeze on release while committing the SVG.
    // Time the next callback separately so it cannot skew the drag sample.
    window.addEventListener("pointerup", () => {
      const released = performance.now();
      requestAnimationFrame(() => { window.releaseFrameMs = round(performance.now() - released); });
    }, {capture: true, once: true});
  }
  return {
    xx, yy, fps: round(steps / seconds), updates, updatesPerSecond: round(updates / seconds), minUpdatesInSecond,
    p95ms: round(times[Math.ceil(steps * 0.95) - 1]), maxMs: round(times.at(-1)),
    overBudget: times.filter(ms => round(ms) > budget).length, swaps,
    firstUpdateMs: updates ? round(changes[0] - inputStart) : null,
    maxUpdateGapMs: round(Math.max(longestGap, end - (changes.at(-1) ?? inputStart))),
  };
}

async function measure(browser, name) {
  const test = cases[name];
  const context = await browser.newContext({locale: "ko-KR", viewport: {width: 1390, height: 935}, deviceScaleFactor: dpr});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(largeImage ? 30000 : 12000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await serveEditor(context, directory);
    const {x, y, marquee} = await setup(page, test);
    await page.mouse.move(x, y);
    if (test.copy) await page.keyboard.down("Alt");
    const button = test.map ? "middle" : "left";
    if (!test.wheel) await page.mouse.down({button});
    await page.waitForTimeout(180);
    const {xx, yy, ...timings} = await page.evaluate(sample, {
      x, y, map: !!test.map, math: !!test.math, wheel: !!test.wheel,
      ink: !!test.ink, property: !!test.property, paper: !!test.paper, direction: test.photo && test.grip ? -1 : 1,
      steps, burst, budget, point, numeric, caption, snap: !!test.snap, marquee, copy: !!test.copy,
    });
    if (!test.wheel) {
      await page.mouse.move(xx, yy);
      await page.mouse.up({button});
      if (test.copy) await page.keyboard.up("Alt");
    }
    await page.waitForTimeout(350);
    if (!test.wheel) {
      await page.waitForFunction(() => Number.isFinite(window.releaseFrameMs));
      timings.releaseFrameMs = await page.evaluate(() => window.releaseFrameMs);
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({name, ...timings}));
    if (check) {
      // Allow timer precision and a short asynchronous pipeline on 60 Hz panels.
      assert(timings.fps >= 59 && timings.p95ms <= budget && timings.updates >= steps * 0.95,
        `${name} missed the 60 Hz editing budget`);
      assert.equal(timings.swaps, 0, "The whole drawing was replaced while editing");
      if (strict) {
        assert(timings.overBudget === 0, `${name} had a ${timings.maxMs} ms frame`);
        assert(timings.maxUpdateGapMs <= budget, `${name} had a ${timings.maxUpdateGapMs} ms gap between updates`);
        assert(timings.updatesPerSecond >= 59, `${name} applied only ${timings.updatesPerSecond} updates/s`);
        assert(timings.minUpdatesInSecond === null || timings.minUpdatesInSecond >= 60,
          `${name} applied only ${timings.minUpdatesInSecond} updates in its slowest second`);
      }
    }
  } finally {
    await context.close();
  }
}

const names = process.argv.slice(2).filter(arg => !["--check", "--strict", "--large-image"].includes(arg));
for (const name of names) assert(Object.hasOwn(cases, name), "Unknown benchmark " + name);
const browser = await launchEditorBrowser();
try {
  console.log(JSON.stringify({
    browser: browser.version(), engine: browser.browserType().name(), steps, burst, dpr, budgetMs: budget, largeImage,
  }));
  for (const name of names.length ? names : Object.keys(cases)) {
    try {
      await measure(browser, name);
    } catch (error) {
      console.error(name, error);
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
