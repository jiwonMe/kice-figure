import test from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput} from "../../src/compile.js";
import {renderSVG} from "../../src/index.js";
import {textAlignmentMode, type TextSources} from "../../src/print/text-source.js";
import {makeNewsClip} from "../../src/diagrams/news/preset.js";
import {clippingPath, newsLayout} from "../../src/diagrams/news/layout.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {placeInFrame} from "../../src/workspace/layer-resize.js";
import {relatedPresets} from "../../src/assistant/native.js";

test("paper name, headline and answer lines remain separately editable and follow a narrower column", async () => {
  const m = makeNewsClip(250, 210);
  const full = newsLayout(m);
  assert.equal(m.x + full.width / 2, 250);
  assert.equal(m.y + full.height / 2, 210);
  assert(full.masthead[0].y < full.ruleY && full.labels[0].y > full.ruleY);
  assert(full.lines.some((l) => l.blank));
  assert(full.lines.some((l) => l.runs.some((q) => q.underline)));
  const narrow = newsLayout({...m, width: 170});
  assert(narrow.labels.length > 1 && narrow.lines.length > full.lines.length);
  assert(narrow.height > full.height);
  const sources: TextSources = new Map();
  const spec = compileFigureInput({figureVersion: 1, page: {width: 500, height: 420}, marks: [m]}, undefined, sources);
  for (const part of ["masthead", "headline", "text"]) {
    const found = [...sources.values()].filter((s) => s.join("/") === "marks/0/" + part);
    assert(found.length > 0 && found.every((s) => textAlignmentMode(s) === "block"));
  }
  const svg = await renderSVG(spec);
  assert.doesNotMatch(svg, /NaN|Infinity|\[\[|__/);
  assert.match(svg, /생활/);
  assert(relatedPresets("신문 기사로 지리 단서 제시").includes("newsClip"));
});
test("a hidden or missing newspaper section takes no space and the cut edge stays inside the sheet", () => {
  const m = makeNewsClip(0, 0);
  const a = newsLayout({...m, showHeadline: false});
  const b = newsLayout({...m, headline: undefined});
  assert.deepEqual(a, b);
  const plain = newsLayout({...m, showMasthead: false, showHeadline: false});
  assert(!plain.strip && plain.bandHeight === 0);
  assert.equal(plain.start, plain.top);
  assert(plain.height < a.height);
  const g = newsLayout({...m, waveDepth: 9, edge: "wave"});
  assert(g.bottom <= g.height - 18);
  assert.equal(clippingPath(g).match(/C/g)?.length, g.waves);
  assert(!clippingPath(newsLayout({...m, edge: "straight"})).includes("C"));
  const tall = newsLayout({...m, height: 440});
  assert.equal(tall.height, 440);
  assert.equal(tall.lines[0].y, newsLayout(m).lines[0].y);
});
test("uniform layout preserves the proportions of type, blank, wave, and anchor geometry", () => {
  const m = {...makeNewsClip(250, 150), waveLength: 40, headlineSize: 19, bandPadding: 6, blankWidth: 50};
  const scaled = placeInFrame(m, {x: 0, y: 0, w: 500, h: 300}, {x: 0, y: 0, w: 250, h: 150}, {x: 0, y: 0});
  for (const k of ["width", "fontSize", "waveLength", "headlineSize", "bandPadding", "blankWidth"] as const)
    assert.equal(scaled[k], m[k]! / 2);
  const {width, height} = newsLayout(m);
  const anchors = drawingAnchors(m);
  assert(anchors.some((p) => p.x === width && p.y === height));
  assert(anchors.some((p) => p.x === width / 2 && p.y === height / 2));
});
