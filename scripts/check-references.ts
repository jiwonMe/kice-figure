import {socialReferences} from "./social-references.js";
import {mathReferences} from "./math-references.js";
import {scienceReferences} from "./science-references.js";
import {circuitReferences} from "./circuit-references.js";
import {spawnSync} from "node:child_process";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {basename, join} from "node:path";
import {fileURLToPath} from "node:url";
import {parseArgs} from "node:util";
import {setDefaultAutoSelectFamilyAttemptTimeout} from "node:net";
import {compileFigureAsync, compileFigureInput} from "../src/compile.js";
import {renderSVG} from "../src/index.js";
import type {ComparisonMetrics} from "./compare-reference.js";
import {writeReferenceGallery, type GalleryCase} from "./reference-gallery.js";

interface ReferenceCase {
  id: string;
  reference: string;
  regions: Record<string, [number, number, number, number]>;
  minimumInkIoU?: Record<string, number>;
}

const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
const fixtures = join(root, "examples", "reference");
const compare = fileURLToPath(new URL("./compare-reference.js", import.meta.url));
async function readJSON<T = unknown>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8"));
}
const usage = "Usage: node dist/scripts/check-references.js [--circuits | --science | --social | --math] [--only <case-id>] [--fonts <directory-or-file> ...] [--regression] [--upmath]";

function scores(region: ComparisonMetrics["global"]) {
  const iou = region.inkIoU === null ? "n/a" : region.inkIoU.toFixed(3);
  return `ink IoU ${iou}  gray MAE ${region.meanAbsoluteGrayError.toFixed(2)}`;
}

async function checkCase({id, reference, regions, minimumInkIoU}: ReferenceCase, fonts: string[], regression = false, upmath = false): Promise<GalleryCase> {
  if (!id || id === "." || id === ".." || basename(id) !== id) throw new Error("Invalid case id");
  const input = await readJSON(join(fixtures, id + ".figure.json"));
  const spec = upmath ? await compileFigureAsync(input) : compileFigureInput(input);
  const svg = await renderSVG(spec);
  const directory = join(root, "test-results", "reference", id);
  await mkdir(directory, {recursive: true});
  const figurePath = join(directory, "figure.svg");
  const regionPath = join(directory, "regions.json");
  await writeFile(figurePath, svg + "\n");
  await writeFile(regionPath, JSON.stringify(regions, null, 2) + "\n");
  const result = spawnSync(process.execPath, [
    compare, join(root, reference), figurePath, directory, ...fonts, "--regions", regionPath
  ], {stdio: "inherit"});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Comparison failed");
  const {global, regions: regionScores, referenceDimensions} = await readJSON<ComparisonMetrics>(join(directory, "metrics.json"));
  console.log(`${id}  ${scores(global)}`);
  for (const [name, region] of Object.entries(regionScores)) console.log(`  ${name}  ${scores(region)}`);
  if (regression) {
    if (!minimumInkIoU) throw new Error("No regression baseline for this case");
    const measured: Record<string, ComparisonMetrics["global"]> = {global, ...regionScores};
    for (const [name, minimum] of Object.entries(minimumInkIoU)) {
      const actual = measured[name]?.inkIoU;
      if (typeof actual !== "number" || !Number.isFinite(actual) || actual < minimum) {
        throw new Error(name + " ink IoU " + actual + " is below the recorded floor " + minimum);
      }
    }
  }
  return {id, reference, description: spec.description, ...referenceDimensions, global};
}

async function main() {
  const {values} = parseArgs({options: {
    circuits: {type: "boolean"}, science: {type: "boolean"}, social: {type: "boolean"}, only: {type: "string"}, fonts: {type: "string", multiple: true, default: []},
    math: {type: "boolean"}, upmath: {type: "boolean"}, regression: {type: "boolean"},
    help: {type: "boolean", short: "h"}
  }});
  if (values.help) return console.log(usage);
  if (values.upmath) setDefaultAutoSelectFamilyAttemptTimeout(3500);
  const suites = [
    {on: values.math, id: "math", title: "수학", list: mathReferences},
    {on: values.social, id: "social", title: "사탐", list: socialReferences},
    {on: values.science, id: "science", title: "과탐", list: scienceReferences},
    {on: values.circuits, id: "circuit", title: "회로", list: circuitReferences},
  ].filter((s) => s.on);
  if (suites.length > 1) throw Error(usage);
  const group = suites[0], suite = group?.id, title = group?.title;
  const manifest: ReferenceCase[] = group ? group.list(root) : await readJSON<ReferenceCase[]>(join(fixtures, "cases.json"));
  if (suite && values.regression) {
    const floors = await readJSON<Record<string, number>>(join(fixtures,suite+"-baselines.json"));
    for (const item of manifest) {
      if (Number.isFinite(floors[item.id])) item.minimumInkIoU = {global:floors[item.id]};
    }
  }
  const cases = values.only === undefined ? manifest : manifest.filter(item => item.id === values.only);
  if (!cases.length) throw new Error(values.only ? `Unknown reference case "${values.only}"` : "Empty reference manifest");
  const results: GalleryCase[] = [];
  for (const entry of cases) {
    try {
      results.push(await checkCase(entry, values.fonts, values.regression, values.upmath));
    } catch (error) {
      console.error(`${entry.id}: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
  if (values.only === undefined && results.length === cases.length) {
    if (suite) {
      results.sort((a,b) => (a.global.inkIoU ?? 0)-(b.global.inkIoU ?? 0));
      const average = (score: (c: GalleryCase) => number) =>
        (results.reduce((total,r) => total+score(r),0) / results.length).toFixed(5);
      console.log(`${title} ${results.length}건 평균  잉크 IoU ${average(r => r.global.inkIoU ?? 0)}  ` +
        `1px 정밀도 ${average(r => r.global.ink.precisionAt1Px ?? 0)}  재현율 ${average(r => r.global.ink.recallAt1Px ?? 0)}  ` +
        `회색조 MAE ${average(r => r.global.meanAbsoluteGrayError)}`);
    }
    const gallery = await writeReferenceGallery(root, results, (values.circuits ? "circuits" : suite ?? "index") + ".html");
    console.log(`비교 갤러리  ${gallery}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
