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
test("all nine portraits are scalable compound paths registered to the published face and hair", async () => {
  const files = referenceInventory(process.cwd()),
    entries = primarySources(files.rows);
  assert.equal(poses.length, Object.keys(faces).length);
  for (const pose of poses) {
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
    assert.doesNotMatch(svg, /<image\b|data:image|base64|<text\b|<foreignObject|undefined|NaN|Infinity/);
    assert.match(svg, /scale\(-1 1\)/);
    assert.ok(svg.includes('viewBox="0 0 ' + s.width + " " + s.height + '"'));
    const a = PNG.sync.read(renderPortableSVG(svg, [], "white").rendered.asPng());
    assert.deepEqual([a.width, a.height], [s.width, s.height]);
    if (pose === "discussion") {
      assert.match(svg, /linearGradient/);
      assert.doesNotMatch(portraitSVG({...m, texture: false}), /linearGradient/);
    }
  }
});
