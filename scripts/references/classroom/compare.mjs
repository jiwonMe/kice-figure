import {Resvg} from "@resvg/resvg-js";
import {writeFileSync, mkdirSync} from "node:fs";
import {dirname} from "node:path";
import {portraitSVG} from "../../../dist/src/diagrams/presenter/svg.js";
import {catalog} from "./catalog.mjs";
import {readSheet} from "./strips.mjs";
import {outline} from "./portrait-art.mjs";
import {poses} from "./poses.mjs";
import {cutout} from "./cutout.mjs";

const [folder, output] = process.argv.slice(2);
if (!output) throw Error("Usage: node scripts/references/classroom/compare.mjs <source-strips> <report.json>");
const empty = () => ({
  pixels: 0,
  error: 0,
  unequal: 0,
  inkArea: 0,
  inkError: 0,
  union: 0,
  both: 0,
  largeError: 0,
  missingInk: 0,
  extraInk: 0,
  interiorHoles: 0,
  outsidePaper: 0,
});
const total = empty();
const round = (v) => Number(v.toFixed(5));
function report(s) {
  return {
    pixels: s.pixels,
    inkArea: s.inkArea,
    unequal: s.unequal,
    largeError: s.largeError,
    missingInk: s.missingInk,
    extraInk: s.extraInk,
    interiorHoles: s.interiorHoles,
    outsidePaper: s.outsidePaper,
    mae: round(s.error / s.pixels),
    inkMAE: round(s.inkError / s.inkArea),
    darkIoU: round(s.both / s.union),
  };
}
let source, sheet;
const portraits = [];
for (const [key, pose] of catalog()) {
  if (source !== pose.id) {
    source = pose.id;
    sheet = readSheet(folder, source);
  }
  const scan = sheet.scan(pose.box);
  const {w, h, gray, sx, sy, x0, y0} = scan;
  const [l, t, , b] = pose.box;
  // Exclude everything outside the chosen silhouette, including desks, lettering
  // and other figures. Compare original samples, before tracing or palette fitting.
  const body = Object.hasOwn(poses, key) ? outline(scan, pose) : cutout(scan, pose);
  const raw = portraitSVG({type: "examPresenter", pose: key, x: 0, y: 0, height: b - t});
  if (/<image\b|base64|<foreignObject|<text\b/i.test(raw) || !raw.includes("<path "))
    throw Error("Unexpected SVG for " + key);
  // The native lattice origin can differ by a fraction of one sample from
  // the rounded crop. Match it without optimizing placement after rendering.
  const box = [x0 - l, y0 - t, w / sx, h / sy].join(" ");
  const svg = raw.replace(
    /<svg [^>]+>/,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}" preserveAspectRatio="none">`,
  );
  const font = {loadSystemFonts: false};
  const rendered = new Resvg(svg, {background: "white", font}).render();
  const transparent = new Resvg(svg, {font}).render().pixels;
  if (rendered.width !== w || rendered.height !== h) throw Error("Unexpected dimensions for " + key);
  const pixels = rendered.pixels,
    stats = empty();
  for (let k = 0; k < gray.length; k++) {
    const expected = body[k] ? gray[k] : 255,
      actual = pixels[4 * k],
      diff = Math.abs(expected - actual);
    stats.pixels++;
    stats.error += diff;
    if (diff) stats.unequal++;
    if (diff >= 65) stats.largeError++;
    if (expected < 160 && actual > 215) stats.missingInk++;
    if (actual < 160 && expected > 215) stats.extraInk++;
    // A white-on-white comparison cannot detect cut-out shirts or solid
    // paper across an opening. Ignore the antialiasing band at the outline.
    if (k >= w && k < w * (h - 1) && k % w && k % w !== w - 1) {
      const alpha = transparent[k * 4 + 3];
      if (alpha < 64 && body[k] && body[k - w] && body[k + w] && body[k - 1] && body[k + 1]) stats.interiorHoles++;
      if (alpha > 191 && !body[k] && !body[k - w] && !body[k + w] && !body[k - 1] && !body[k + 1]) stats.outsidePaper++;
    }
    if (expected < 248 || actual < 248) {
      stats.inkArea++;
      stats.inkError += diff;
    }
    if (expected < 128 || actual < 128) stats.union++;
    if (expected < 128 && actual < 128) stats.both++;
  }
  if (!stats.both) throw Error("Empty portrait: " + key);
  for (const field of Object.keys(total)) total[field] += stats[field];
  portraits.push({id: key, title: pose.title, source, width: w, height: h, ...report(stats)});
}
const summary = {count: portraits.length, sources: new Set(portraits.map((p) => p.source)).size, ...report(total)};
mkdirSync(dirname(output), {recursive: true});
writeFileSync(
  output,
  JSON.stringify(
    {
      comparison:
        "Source portrait on white, PDF sample grid; MAE in 0–255 levels; ink is the union below 248; dark IoU below 128. Large errors >=65. Missing or extra ink crosses 160 and 215. Holes and outside paper use alpha below 64 and above 191 away from the 1-sample outline.",
      summary,
      portraits,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(summary));
for (const p of portraits.sort((a, b) => b.inkMAE - a.inkMAE).slice(0, 10))
  console.log(p.id, p.title, p.mae, p.inkMAE, p.darkIoU);
