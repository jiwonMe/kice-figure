import {createHash} from "node:crypto";
import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {PNG} from "pngjs";
import {renderPortableSVG} from "../src/print/portable-svg.js";

type Image = Pick<PNG, "width" | "height" | "data">;
type Region = [x: number, y: number, width: number, height: number];
type Masks = ReturnType<typeof masks>;

const inkThreshold = 192;

function grayImage(png: Image) {
  const gray = new Uint8Array(png.width * png.height);
  for (let i = 0; i < gray.length; ++i) {
    const p = i * 4;
    const alpha = png.data[p + 3] / 255;
    const luma = 0.2126 * png.data[p] + 0.7152 * png.data[p + 1] + 0.0722 * png.data[p + 2];
    gray[i] = Math.round(alpha * luma + (1 - alpha) * 255);
  }
  return gray;
}

function masks(gray: Uint8Array, width: number, height: number) {
  const ink = gray.map((value) => Number(value < inkThreshold));
  // An ink pixel bordering paper in a cardinal direction lies on an edge.
  const edge = ink.map((value, i) =>
    Number(
      value &&
        (i % width === 0 ||
          i % width === width - 1 ||
          i < width ||
          i >= width * (height - 1) ||
          !ink[i - 1] ||
          !ink[i + 1] ||
          !ink[i - width] ||
          !ink[i + width])
    )
  );
  return {gray, ink, edge};
}

function checkRegion(name: string, rect: unknown, width: number, height: number): asserts rect is Region {
  if (!Array.isArray(rect) || rect.length !== 4 ||
      !rect.every((value): value is number => typeof value === "number" && Number.isSafeInteger(value))) {
    throw new Error(`Region ${name} must contain four integer coordinates [x, y, width, height]`);
  }
  const [x, y, w, h] = rect;
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > width || y + h > height) {
    throw new Error(`Region ${name} lies outside the ${width} × ${height} image or has no area`);
  }
}

function near(mask: Uint8Array, stride: number, x: number, y: number, [left, top, w, h]: Region) {
  for (let row = Math.max(top, y - 1); row <= Math.min(top + h - 1, y + 1); ++row) {
    for (let col = Math.max(left, x - 1); col <= Math.min(left + w - 1, x + 1); ++col) {
      if (mask[row * stride + col]) return true;
    }
  }
  return false;
}

function summarize(reference: Masks, render: Masks, stride: number, region: Region) {
  let intersection = 0,
    union = 0,
    absError = 0;
  const [left, top, w, h] = region;
  function score(key: "ink" | "edge") {
    let referencePixels = 0,
      renderedPixels = 0,
      matchedReference = 0,
      matchedRender = 0;
    const a = reference[key],
      b = render[key];
    for (let y = top; y < top + h; ++y) {
      for (let x = left; x < left + w; ++x) {
        const i = y * stride + x;
        if (key === "ink") {
          intersection += a[i] & b[i];
          union += a[i] | b[i];
          absError += Math.abs(reference.gray[i] - render.gray[i]);
        }
        if (a[i]) {
          referencePixels++;
          if (near(b, stride, x, y, region)) matchedReference++;
        }
        if (b[i]) {
          renderedPixels++;
          if (near(a, stride, x, y, region)) matchedRender++;
        }
      }
    }
    return {
      referencePixels,
      renderedPixels,
      precisionAt1Px: renderedPixels ? matchedRender / renderedPixels : null,
      recallAt1Px: referencePixels ? matchedReference / referencePixels : null
    };
  }
  const ink = score("ink");
  const edge = score("edge");
  return {
    bounds: region,
    inkIoU: union ? intersection / union : null,
    meanAbsoluteGrayError: absError / (w * h),
    ink, edge
  };
}

export function compareImages(referencePng: Image, renderedPng: Image, regions: Record<string, unknown> = {}) {
  const {width, height} = referencePng;
  if (width !== renderedPng.width || height !== renderedPng.height) {
    throw new Error(
      `Native dimensions differ: reference ${width} × ${height}, SVG ${renderedPng.width} × ${renderedPng.height}. Compare at identical dimensions.`
    );
  }
  if (!regions || typeof regions !== "object" || Array.isArray(regions)) {
    throw new Error("Regions must be a JSON object mapping names to [x, y, width, height]");
  }
  const a = masks(grayImage(referencePng), width, height);
  const b = masks(grayImage(renderedPng), width, height);
  const reports = Object.entries(regions).map(([name, rect]) => {
    checkRegion(name, rect, width, height);
    return [name, summarize(a, b, width, rect)] as const;
  });
  const overlay = new PNG({width, height});
  for (let i = 0; i < a.gray.length; ++i) {
    overlay.data[i * 4] = b.gray[i];
    overlay.data[i * 4 + 1] = overlay.data[i * 4 + 2] = a.gray[i];
    overlay.data[i * 4 + 3] = 255;
  }
  return {
    overlay,
    metrics: {
      referenceDimensions: {width, height},
      renderedDimensions: {width, height},
      inkThresholdExclusive: inkThreshold,
      tolerance: "Chebyshev distance ≤ 1 pixel inside each region",
      edgeDefinition: "ink pixel with a paper or exterior neighbor in the four cardinal directions",
      grayErrorRange: [0, 255],
      overlayColors: {reference: "red", render: "cyan", overlap: "grayscale"},
      global: summarize(a, b, width, [0, 0, width, height]),
      regions: Object.fromEntries(reports)
    }
  };
}

export type ComparisonMetrics = ReturnType<typeof compareImages>["metrics"];

function main([ref, svgPath, out, ...args]: string[]) {
  if (!ref || !svgPath || !out)
    throw new Error(
      "Usage: node dist/scripts/compare-reference.js <reference.png> <render.svg> <out-directory> [font-directory-or-file ...] [--regions regions.json]"
    );
  const regionAt = args.indexOf("--regions");
  let regions: Record<string, unknown> = {};
  let regionPath;
  if (regionAt >= 0) {
    regionPath = args[regionAt + 1];
    if (!regionPath) throw new Error("Supply a JSON file after --regions");
    regions = JSON.parse(readFileSync(regionPath, "utf8"));
    args.splice(regionAt, 2);
  }
  const outputs = ["render.png", "overlay.png", "metrics.json", "portable.svg"].map((name) => resolve(out, name));
  if ([ref, svgPath, regionPath].some((file) => file !== undefined && outputs.includes(resolve(file)))) {
    throw new Error("Choose an output directory separate from the input files");
  }
  const referenceFile = readFileSync(ref);
  const svgFile = readFileSync(svgPath);
  const reference = PNG.sync.read(referenceFile);
  const {svg, rendered, fonts, files} = renderPortableSVG(svgFile.toString("utf8"), args, "white");
  files.forEach((file) => console.error("Font:", file));
  const png = rendered.asPng();
  const {overlay, metrics} = compareImages(reference, PNG.sync.read(png), regions);
  const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  const report = {
    ...metrics,
    sha256: {referencePng: sha256(referenceFile), figureSvg: sha256(svgFile), renderPng: sha256(png)},
    fonts
  };
  mkdirSync(out, {recursive: true});
  writeFileSync(outputs[3], svg);
  writeFileSync(outputs[0], png);
  writeFileSync(outputs[1], PNG.sync.write(overlay));
  writeFileSync(outputs[2], JSON.stringify(report, null, 2) + "\n");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
