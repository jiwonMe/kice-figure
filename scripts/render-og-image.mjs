// Refresh the checked-in share image from a production homepage, without a server.
import assert from "node:assert/strict";
import {mkdir, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {serveEditor} from "./editor-cases/static-files.mjs";

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "editor/public");
const built = resolve(root, "dist/editor");
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: {width: 1200, height: 630},
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  await serveEditor(context, built);
  const page = await context.newPage();
  await page.goto("http://figure.test/");
  await page.locator(".introduction").waitFor();
  await page.evaluate(() => {
    const title = document.querySelector(".introduction h1");
    document.querySelector(".introduction p").textContent = title.innerText.replace(/\s+/g, " ");
    title.replaceWith(document.querySelector(".wordmark"));
  });
  await page.addStyleTag({content: `
    .home-header, .home-footer, .home-primary, .canvas-heading, .home-help,
    main > section:not(.introduction, .playground), .sheet-name, .home-dock i, .home-dock i ~ button { display: none; }
    .introduction { padding: 27px 0 31px; }
    .wordmark { display: flex; width: max-content; margin: auto; font-size: 78px; font-weight: 685;
      line-height: 1.11; gap: 13px; letter-spacing: -.06em; }
    .wordmark svg { width: 86px; height: 86px; }
    .introduction p { margin: 10px auto 0; width: max-content; font-size: 28px; font-weight: 495;
      letter-spacing: -.047em; line-height: 1.2; color: #555; }
    .playground { width: 1100px; height: 425px; }
    .home-dock { padding: 5px; bottom: 10px; gap: 4px; }
    .home-dock button { width: 33px; height: 30px; }
    .globe { width: 47%; top: 46%; }
    .graph { width: 22.5%; left: 10%; top: 49%; }
    .prism { width: 17.3%; top: 24%; left: 90%; }
    .titration { width: 17.1%; top: 74%; left: 88%; }
    .specimen .presenter { opacity: 0; }
    .specimen.globe .presenter { opacity: 1; --rest-x: 70%; --rest-y: 53%; }
    .presenter svg { width: 37px; }
    .presenter b { font-size: 17px; }
  `});
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator(".specimen .sample-art").count(), 4);
  const safe = await page.locator(".introduction .wordmark, .introduction p, .globe, .home-dock").evaluateAll(nodes =>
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
