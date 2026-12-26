// Refresh the checked-in share image from a production homepage, without a server.
import assert from "node:assert/strict";
import {mkdir, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {serveEditor} from "./editor-cases/static-files.mjs";

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "editor/public");
const built = resolve(root, process.env.EDITOR_BUILD || "dist/editor");
// Repaint the whole map so previous animation frames don't affect the PNG.
const browser = await chromium.launch({args: ["--disable-partial-raster"]});
try {
  const context = await browser.newContext({
    locale: 'ko-KR',
    viewport: {width: 1200, height: 630},
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
  });
  await serveEditor(context, built);
  const page = await context.newPage();
  // Hold the first gesture on the Seoul pin, before the route starts moving.
  await page.clock.install({time: new Date(2026, 0, 1)});
  await page.clock.pauseAt(new Date(2026, 0, 1, 0, 0, 1));
  await page.goto("http://figure.test/");
  await page.locator(".introduction").evaluate(intro => intro.prepend(document.querySelector(".home-header .wordmark")));
  await page.addStyleTag({content: `
    .home-header, .home-footer, .introduction p, .home-primary, .canvas-heading, .home-help,
    main > section:not(.introduction, .playground), .sheet-name { display: none; }
    .introduction { padding: 22px 0 24px; }
    .wordmark { display: flex; width: max-content; margin: auto; font-size: 36px; line-height: 1.1; gap: 8px; }
    .wordmark svg { width: 40px; height: 40px; }
    .introduction h1 { width: max-content; margin: 14px auto 0; font-size: 60px; }
    .playground { width: 1100px; height: 370px; }
    .home-dock { padding: 5px; bottom: 9px; gap: 4px; }
    .home-dock button { width: 33px; height: 30px; }
    .specimen { animation: none; }
    .globe { width: 40.7%; top: 45%; }
    .atlas-title { font-size: 4.6cqw; }
    .graph { width: 20.8%; left: 9.6%; }
    .prism { width: 16.4%; top: 26%; left: 89.5%; }
    .titration { width: 16%; top: 74%; left: 87.5%; }
    .globe .presenter svg { width: 34px; }
    .globe .presenter b { font-size: 16px; margin-left: 4px; }
    .globe .demo-guides path:not(.rail) { stroke-width: 2px; }
    .globe .demo-handle circle:first-child { r: 12px; opacity: .8; }
  `});
  await page.clock.runFor(960);
  await page.locator(".globe .demo-handle").waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator(".specimen .sample-art").count(), 4);
  assert.equal(await page.locator(".home-organizations:visible").count(), 0);
  const safe = await page.locator(".introduction .wordmark, .introduction h1, .globe, .home-dock").evaluateAll(nodes =>
    nodes.every(node => {
      const box = node.getBoundingClientRect();
      return box.left >= 285 && box.right <= 915 && box.top >= 0 && box.bottom <= 630;
    }),
  );
  assert(safe, "The Figure Studio title or globe is clipped in a square share preview");
  const png = await page.screenshot({animations: "disabled"});
  await mkdir(output, {recursive: true});
  for (const dir of [output, built]) await writeFile(resolve(dir, "og-image.png"), png);
  console.log("editor/public/og-image.png (1200 × 630)");
} finally {
  await browser.close();
}
