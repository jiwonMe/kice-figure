import {mkdirSync, readFileSync, readdirSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {PNG} from "pngjs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../../dist/src/index.js";
import {renderPortableSVG} from "../../../dist/src/print/portable-svg.js";
import {compareImages} from "../../../dist/scripts/compare-reference.js";
import {primarySources, referenceInventory} from "../../../dist/scripts/references/inventory.js";

const out = process.argv[2] ?? "test-results/kice-classroom-scenes";
mkdirSync(out, {recursive: true});
const files = referenceInventory(process.cwd());
const sources = primarySources(files.rows);
const ids = readdirSync("src/print/imprints/sheets")
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => f.slice(0, -5));
const report = {};
for (const id of ids) {
  const raw = JSON.parse(readFileSync(join(files.fixtures, id + ".figure.json")));
  delete raw.$schema;
  const f = assertFigureSchema(raw);
  const svg = (await renderSVG(compileFigure(f))).replace(/<text\b[^>]*(?:\/>|>\s*<\/text>)/g, "");
  if (/<image\b|data:image|base64|<text\b|NaN|Infinity/.test(svg)) throw Error(id + " needs font-free outlines");
  const {rendered} = renderPortableSVG(svg, [], "white");
  const original = PNG.sync.read(readFileSync(files.original(sources.get(id))));
  if (rendered.width !== original.width || rendered.height !== original.height) throw Error(id + " changed dimensions");
  const {metrics} = compareImages(original, PNG.sync.read(rendered.asPng()));
  report[id] = {
    ...metrics.global,
    width: original.width,
    height: original.height,
    threshold: metrics.inkThresholdExclusive,
    link: "https://kice-figure.vercel.app/?figure=" + id,
  };
  writeFileSync(join(out, id + ".svg"), svg);
  writeFileSync(join(out, id + ".figure.json"), JSON.stringify(raw, null, 2) + "\n");
  console.log(id, metrics.global.inkIoU.toFixed(5), metrics.global.meanAbsoluteGrayError.toFixed(3));
}
writeFileSync(join(out, "metrics.json"), JSON.stringify(report, null, 2) + "\n");
