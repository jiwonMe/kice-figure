import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import {launchEditorBrowser, serveEditor} from "./editor-cases/static-files.mjs";
import home from "./editor-cases/home.mjs";
import editMotion from "./editor-cases/edit-motion.mjs";
import isolines from "./editor-cases/isolines.mjs";
import canvasProperties from "./editor-cases/canvas-properties.mjs";
import sections from "./editor-cases/sections.mjs";
import routeStrip from "./editor-cases/route-strip.mjs";
import profile from "./editor-cases/profile.mjs";
import seismic from "./editor-cases/seismic.mjs";
import gridMap from "./editor-cases/grid-map.mjs";
import probability from "./editor-cases/probability.mjs";
import pointSelection from "./editor-cases/math/point-selection.mjs";
import mathBranches from "./editor-cases/math/branches.mjs";
import mathRelations from "./editor-cases/math/relations.mjs";
import snapping from "./editor-cases/math/snapping.mjs";
import heldMotion from "./editor-cases/math/holds.mjs";
import mathPanel from "./editor-cases/math/inspector.mjs";
import pointInspector from "./editor-cases/math/point-inspector.mjs";
import pointScrub from "./editor-cases/math/point-scrub.mjs";
import pointControls from "./editor-cases/math/point-controls.mjs";
import motion from "./editor-cases/math/point-motion.mjs";
import mathAssets from "./editor-cases/math/assets.mjs";
import pointBrowser from "./editor-cases/math/point-browser.mjs";
import linkedSheets from "./editor-cases/math/linked-sheets.mjs";
import sliders from "./editor-cases/math/sliders.mjs";
import fills from "./editor-cases/math/fills.mjs";
import construction from "./editor-cases/math/construction.mjs";
import math from "./editor-cases/math.mjs";
import illustration from "./editor-cases/illustration.mjs";
import library from "./editor-cases/library.mjs";
import mapZones from "./editor-cases/map-zones.mjs";
import mapSnapping from "./editor-cases/map-snapping.mjs";
import mapRoutes from "./editor-cases/map-routes.mjs";
import maps from "./editor-cases/maps.mjs";
import autosave from "./editor-cases/autosave.mjs";
import assistant from "./editor-cases/assistant.mjs";
import fromBlank from "./editor-cases/from-blank.mjs";
import boardSnapping from "./editor-cases/point-snapping.mjs";
import workspace from "./editor-cases/workspace.mjs";
import selection from "./editor-cases/selection.mjs";
import structure from "./editor-cases/structure.mjs";
import fields from "./editor-cases/fields.mjs";
import optics from "./editor-cases/optics.mjs";
import mechanics from "./editor-cases/mechanics.mjs";
import suspension from "./editor-cases/suspension.mjs";
import integrated from "./editor-cases/integrated.mjs";
import chemistry from "./editor-cases/chemistry.mjs";
import digitize from "./editor-cases/digitize.mjs";
import plotLinks from "./editor-cases/plot-links.mjs";
import charts from "./editor-cases/charts.mjs";
import classroom from "./editor-cases/classroom.mjs";
import tables from "./editor-cases/table.mjs";
import quickSearch from "./editor-cases/quick-search.mjs";
import searchSelect from "./editor-cases/search-select.mjs";
import layerBlend from "./editor-cases/layer-blend.mjs";
import cladeChecks from "./editor-cases/cladogram.mjs";
import {selectChoice} from "./editor-cases/select.mjs";

const tests = {
  ...home,
  ...quickSearch,
  ...searchSelect,
  ...layerBlend,
  ...cladeChecks,
  ...math,
  ...pointSelection,
  ...pointControls,
  ...pointScrub,
  ...mathPanel,
  ...pointInspector,
  ...heldMotion,
  ...snapping,
  ...mathRelations,
  ...mathBranches,
  ...motion,
  ...mathAssets,
  ...pointBrowser,
  ...linkedSheets,
  ...sliders,
  ...fills,
  ...construction,
  ...sections,
  ...probability,
  ...routeStrip,
  ...profile,
  ...seismic,
  ...gridMap,
  ...editMotion,
  ...isolines,
  ...canvasProperties,
  ...illustration,
  ...library,
  ...maps,
  ...mapRoutes,
  ...mapSnapping,
  ...mapZones,
  ...workspace,
  ...boardSnapping,
  ...assistant,
  ...autosave,
  ...fromBlank,
  ...selection,
  ...charts,
  ...classroom,
  ...tables,
  ...plotLinks,
  ...digitize,
  ...structure,
  ...fields,
  ...optics,
  ...mechanics,
  ...suspension,
  ...integrated,
  ...chemistry,
};
const requested = process.argv.slice(2);
for (const name of requested) assert(Object.hasOwn(tests, name), "Unknown editor test " + name);
const directory = path.resolve(process.env.EDITOR_BUILD || "dist/editor");
const dir = path.resolve("test-results/science-editor");
fs.mkdirSync(dir, {recursive: true});
const browser = await launchEditorBrowser();

// Exercise the built application in isolated documents, including local fonts
// and the compiled library. No external resources or development server.
async function check(name, imageCase) {
  const context = await browser.newContext({
    locale: "ko-KR",
    viewport: {width: 1390, height: 935},
    deviceScaleFactor: imageCase?.dpr ?? (name === "editImageAppearance" ? 2 : 1),
    acceptDownloads: true,
    hasTouch: ["homePhone", "canvasPinch", "tableTouch", "panelPhone", "quickPhone", "tracePhone", "libraryPhone", "selectTouch", "suspensionPhone", "integratedPhone", "mathAxisPhone", "mathAttachPhone", "mathSnapTouch", "mathHoldPhone", "mathGroupPhone", "mathPanelPhone", "mathSheetResize", "mathRulePhone", "mathBranchPhone", "mathBuildPhone", "mathBindPhone", "mathScrubRatio"].includes(name),
  });
  const page = await context.newPage();
  const errors = [];
  const expected = [];
  page.setDefaultTimeout(imageCase?.large ? 30000 : 8000);
  page.on("console", (m) => {
    if (m.type() === "error") errors.push({url: m.location().url, text: m.text()});
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await serveEditor(context, directory, name);
  const click = async (text) => page.getByText(text, {exact: true}).first().click();
  const shot = async (name) => page.screenshot({path: path.join(dir, name + ".png")});
  const wait = async (ms = 160) => page.waitForTimeout(ms);
  const attr = (title) => {
    const text = JSON.stringify(title);
    return page.locator(`[data-ui-hint=${text}],[data-ui-hint][aria-label=${text}],[data-ui-hint][aria-description=${text}]`).first();
  };
  const json = async () => {
    await attr("JSON 편집").click();
    const val = JSON.parse(await page.locator("textarea.code").inputValue());
    await page.keyboard.press("Escape");
    await wait(240);
    return val;
  };
  const open = async (f, id) => {
    await page.locator(".filename").click();
    await selectChoice(page.locator('[aria-label="전체 형식"]'), {label: f});
    await page.locator(".library .search input").fill(id);
    await page.locator(".results button").first().click();
    await page.locator(".library").waitFor({state: "hidden"});
    await wait();
  };
  const insert = async (f) => {
    await page.locator(".insert-trigger").click();
    await page.locator(".insert-dialog input").fill(f);
    await page.locator(".insert-list button").first().click();
    await wait(310);
  };
  const handle = (l) =>
    page
      .getByRole("button", {name: l})
      .first()
      .locator(".part-outline, .generation-tab > rect, .branch-ridges, .piston-grip > rect, .handle-target")
      .first();
  const tap = async (el) => {
    const b = await el.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await wait();
  };
  const drag = async (el, dx, dy) => {
    const b = await el.boundingBox();
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, {steps: 6});
    await page.mouse.up();
    await wait(220);
  };

  const fresh = async () => {
    // These independent drawing exercises start on a new artboard. Reload now restores the workspace.
    await page.goto(new URL("/?new", page.url()).href);
    await page.locator(".insert-trigger").waitFor();
  };
  const get = async () => (await json()).marks[0];
  const last = async () => (await json()).marks.at(-1);
  const h = (name, part = ".handle-target") => page.getByRole("button", {name, exact: true}).locator(part).first();
  const pick = async (label, value) => {
    await selectChoice(page.locator('[data-select-trigger][aria-label="' + label + '"]'), value);
    await wait();
  };
  try {
    const landing = Object.hasOwn(home, name);
    await page.goto("http://figure.test/" + (landing ? "" : "editor"));
    await page.locator(landing ? ".playground" : ".insert-trigger").waitFor();
    await tests[name]({
      page,
      imageCase,
      expectConsoleError: (url, text) => expected.push({url, text}),
      fresh,
      wait,
      click,
      shot,
      attr,
      json,
      get,
      last,
      open,
      insert,
      handle,
      tap,
      drag,
      h,
      pick,
    });
    assert.deepEqual(errors, expected);
    console.log("✓ " + name);
  } catch (e) {
    console.error("✕ " + name, e, ...errors);
    process.exitCode = 1;
    await shot("failure-" + name);
  } finally {
    await context.close();
  }
}
try {
  for (const name of requested.length ? requested : Object.keys(tests)) {
    if (name === "editImageAppearance" && process.env.EDITOR_IMAGE_MATRIX === "1") {
      for (const dpr of [1, 2]) for (const large of [false, true]) for (const zoom of [0.85, 1, 1.137, 1.25]) {
        await check(name, {dpr, large, zoom});
      }
    } else await check(name);
  }
} finally {
  await browser.close();
}
