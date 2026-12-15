import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {PNG} from "pngjs";
import {
  assertFigureSchema,
  compileFigure,
  renderSVG,
  type FigureSpec,
  type ExamPresenterMark as Presenter,
} from "../../src/index.js";
import {
  poses,
  poseInfo,
  presenterLayout,
  makePresenter,
  reframePresenter,
  movePresenterHand,
} from "../../src/diagrams/presenter/geometry.js";
import {createHash} from "node:crypto";
import {findPortraits, isPresenterPose, portraitGroups, portraitEntry} from "../../src/diagrams/presenter/catalog.js";
import {portraitDrawing} from "../../src/diagrams/presenter/portrait-library.js";
import {portraitSVG} from "../../src/diagrams/presenter/svg.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {renderPortableSVG} from "../../src/print/portable-svg.js";
import {primarySources, referenceInventory} from "../../scripts/references/inventory.js";

function doc(mark: Presenter, width = 660, height = 480): FigureSpec {
  return {figureVersion: 1, background: "white", page: {width, height}, marks: [mark]};
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.001, a + " vs " + b);

// Only the unobstructed head, away from screen, cuff and speech balloons.
// These are absolute source coordinates independent of the traced paths.
const faces = {
  lecture: [33, 91, 98, 159],
  seminar: [683, 76, 736, 132],
  discussion: [647, 158, 713, 236],
  talk: [38, 165, 100, 226],
  spin: [109, 224, 181, 324],
  pupilA: [120, 465, 179, 501],
  pupilB: [282, 465, 339, 500],
  pupilC: [461, 465, 520, 502],
  pupilD: [649, 465, 713, 498],
};
async function render(mark: Presenter, width: number, height: number) {
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc(mark, width, height))));
  assert.doesNotMatch(svg, /<image\b|data:image|base64|NaN|Infinity/);
  assert.match(svg, /<path[^>]+d="M[^"]*[cC]/);
  const png = PNG.sync.read(renderPortableSVG(svg, [], "white").rendered.asPng());
  assert.deepEqual([png.width, png.height], [width, height]);
  return {svg, png};
}
test("the original nine classroom portraits are scalable compound paths registered to the published face and hair", async () => {
  const files = referenceInventory(process.cwd()),
    entries = primarySources(files.rows);
  for (const pose of Object.keys(faces) as (keyof typeof faces)[]) {
    const p = poseInfo(pose),
      {width, height} = p;
    const ref = PNG.sync.read(readFileSync(files.original(entries.get(p.source)!)));
    const m: Presenter = {type: "examPresenter", x: 0, y: 0, pose, height};
    const {png} = await render(m, width, height);
    const flip = await render({...m, facing: p.facing === "left" ? "right" : "left"}, width, height);
    let ink = 0,
      outside = 0,
      error = 0,
      symmetry = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const k = (y * width + x) * 4;
        if (png.data[k] === 255) outside++;
        if (png.data[k] < 180) ink++;
        symmetry += Math.abs(png.data[k] - flip.png.data[(y * width + width - 1 - x) * 4]);
      }
    const [x0, y0, x1, y1] = faces[pose];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        error += Math.abs(png.data[((y - p.top) * width + x - p.left) * 4] - ref.data[(y * ref.width + x) * 4]);
      }
    const mean = error / ((x1 - x0) * (y1 - y0));
    assert.ok(mean < 13, pose + " mean face error " + mean);
    assert.ok(symmetry / (width * height) < 2, pose + " mirror drift " + symmetry / (width * height));
    assert.ok(ink > width * height * 0.035 && outside > width * height * 0.12, pose + " needs a silhouette");
  }
});

test("the teaching hand keeps its target through a pose change and switch of direction", () => {
  const m = makePresenter(315, 178, 1, "talk");
  const target = (v: Presenter) => {
    const {tip} = presenterLayout(v);
    assert.ok(tip);
    assert.ok(drawingAnchors(v).some((a) => a.name === "손끝" && a.x === tip.x && a.y === tip.y));
    return {x: tip.x + v.x, y: tip.y + v.y};
  };
  const a = target(m);
  const altered = reframePresenter(m, {pose: "seminar", height: 280, facing: "left"}, true);
  const b = target(altered);
  near(a.x, b.x);
  near(a.y, b.y);
  const q = presenterLayout(altered);
  const moved = movePresenterHand(altered, q.tip!.x + 4, q.tip!.y - 25, true);
  near(moved.x, altered.x);
  near(moved.y, altered.y - 25);
  const pupil = reframePresenter(m, {pose: "pupilC", height: 100}, true);
  near(pupil.x + presenterLayout(pupil).center.x, m.x + presenterLayout(m).center.x);
  near(pupil.y + pupil.height, m.y + m.height);
  assert.equal(movePresenterHand(pupil, 0, 0), pupil);
  assert.throws(() => assertFigureSchema(doc({...pupil, height: -1})));
  assert.throws(() => assertFigureSchema(doc({...pupil, pose: "random" as Presenter["pose"]})));
});

test("enlargements, annotation and shirt weave stay vector and the line-art switch preserves geometry", async () => {
  const pose = "discussion",
    p = poseInfo(pose);
  const m: Presenter = {
    type: "examPresenter",
    x: 0,
    y: 0,
    height: p.height * 2,
    pose,
    annotations: [{x: 60, y: 10, text: "교사"}],
  };
  const {svg} = await render(m, p.width * 2, p.height * 2);
  assert.match(svg, /교사/);
  assert.match(svg, /linearGradient/);
  assert.match(svg, /scale\(2/);
  const simple = await render({...m, ink: "#283848", shading: 0, detail: "native"}, p.width * 2, p.height * 2);
  assert.match(simple.svg, /#283848/);
  assert.doesNotMatch(simple.svg, /linearGradient/);
  assert.throws(() => assertFigureSchema(doc({...m, shading: 1.5})));
  near(presenterLayout(m).width, p.width * 2);
});
test("the standalone artwork uses the same Bézier paths and paper-free viewBox in all directions", () => {
  for (const pose of poses) {
    const s = poseInfo(pose);
    const m: Presenter = {
      type: "examPresenter",
      x: 250,
      y: 45,
      pose,
      height: s.height,
      facing: s.facing === "left" ? "right" : "left",
    };
    const svg = portraitSVG(m);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size, pose);
    for (const [, target] of svg.matchAll(/url\(#([^)]+)\)/g)) {
      assert.ok(svg.includes('<linearGradient id="' + target + '"'), pose);
    }
    assert.doesNotMatch(svg, /<image\b|data:image|base64|<text\b|<foreignObject|undefined|NaN|Infinity/);
    assert.match(svg, /scale\(-1 1\)/);
    assert.ok(svg.includes('viewBox="0 0 ' + s.width + " " + s.height + '"'));
    const a = PNG.sync.read(renderPortableSVG(svg, [], "white").rendered.asPng());
    assert.deepEqual([a.width, a.height], [s.width, s.height]);
    if (pose === "discussion") {
      assert.match(svg, /linearGradient/);
      // Mirrored sweater, between the collar and first diagonal crease.
      const cloth = a.data[4 * (115 * a.width + (s.width - 99))];
      assert.ok(cloth > 180 && cloth < 250, "Expected the weave over the white silhouette: " + cloth);
      assert.doesNotMatch(portraitSVG({...m, texture: false}), /linearGradient/);
    }
  }
});
test("portrait searches keep source aliases, category and saved order without leaking unsupported values", () => {
  assert.deepEqual(findPortraits("2023 수능 사문 16번"), ["athlete"]);
  assert.ok(findPortraits("물1 2023 수능 2번", "class").includes("uniformFront"));
  assert.ok(findPortraits("동양 갓", "east").includes("scholarGat"));
  assert.ok(findPortraits("교복 안경").includes("glassBoy"));
  assert.ok(findPortraits("한복").includes("hanbok"));
  assert.deepEqual(findPortraits("한복", "studio"), []);
  assert.deepEqual(findPortraits("학생", undefined, ["pupilC", "pupilA"]), ["pupilC", "pupilA"]);
  assert.equal(isPresenterPose("toString"), false);
  assert.equal(isPresenterPose("__proto__"), false);
});

test("every gallery entry has a registered source, unique drawing and valid hand coordinates", () => {
  const sources = JSON.parse(readFileSync("scripts/references/classroom/sources.json", "utf8"));
  const seen = new Set<string>();
  const labels = new Set<string>();
  const groups = new Set<string>();
  for (const pose of poses) {
    const p = poseInfo(pose);
    assert.ok(p.width > 0 && p.height > 0 && p.title.trim() && p.keywords && p.subject, pose);
    assert.ok(
      sources[p.source]?.sha256?.match(/^[a-f0-9]{64}$/) && !portraitEntry(pose).sourceCaption.includes("undefined"),
      p.source,
    );
    assert.ok(Object.hasOwn(portraitGroups, p.group), pose);
    assert.ok(!labels.has(p.title), p.title);
    labels.add(p.title);
    groups.add(p.group);
    if (p.hand) assert.ok(p.hand.x >= 0 && p.hand.x <= p.width && p.hand.y > 0 && p.hand.y <= p.height, pose);
    const drawing = portraitDrawing(pose);
    const outline = drawing
      .filter((layer) => layer.part === "ink")
      .map((layer) => layer.d)
      .join("");
    assert.ok(/[cC]/.test(outline) && !/undefined|NaN/.test(outline), pose);
    const hash = createHash("sha256").update(outline).digest("hex");
    assert.ok(!seen.has(hash), pose);
    seen.add(hash);
    assert.doesNotThrow(() => assertFigureSchema(doc(makePresenter(330, 176, 1, pose))), pose);
  }
  assert.equal(groups.size, Object.keys(portraitGroups).length);
  assert.ok(poses.length >= 240);
});
test("tabletops are removed from a presenter but white shirts, palms and sleeves stay opaque", () => {
  for (const [pose, x, y, opaque] of [
    ["anchor", 10, 189, false],
    ["deskNews", 10, 245, false],
    ["glassesNews", 10, 150, false],
    ["badge", 18, 3, false],
    ["summerLeft", 53, 135, true],
    ["summerWavy", 55, 112, true],
    ["teeReport", 37, 76, true],
    ["shortHair", 129, 101, true],
    ["cueCard", 145, 116, true],
    ["raised", 220, 247, true],
    ["reporter", 17, 128, true],
  ] as const) {
    const p = poseInfo(pose);
    const svg = portraitSVG({type: "examPresenter", x: 0, y: 0, height: p.height, pose});
    const png = PNG.sync.read(renderPortableSVG(svg, [], "transparent").rendered.asPng());
    assert.equal(png.data[(y * png.width + x) * 4 + 3] > 170, opaque, pose);
  }
});
