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
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {renderPortableSVG} from "../../src/print/portable-svg.js";
import {primarySources, referenceInventory} from "../../scripts/references/inventory.js";

function doc(mark: Presenter, width = 660, height = 480): FigureSpec {
  return {figureVersion: 1, background:"white", page: {width, height}, marks: [mark]};
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.001, a + " vs " + b);

test("each transparent cut-out reproduces the exact ink of its own exam, including antialiased edges", async () => {
  const files = referenceInventory(process.cwd()),
    entries = primarySources(files.rows);
  assert.ok(poses.length >= 9);
  for (const pose of poses) {
    const p = poseInfo(pose),
      {width, height} = p;
    const ref = PNG.sync.read(readFileSync(files.original(entries.get(p.source)!)));
    const mark: Presenter = {type: "examPresenter", x: 0, y: 0, pose, height};
    const out = await renderSVG(compileFigure(assertFigureSchema(doc(mark, width, height))));
    const png = PNG.sync.read(renderPortableSVG(out, [], "white").rendered.asPng());
    assert.deepEqual([png.width, png.height], [width, height]);
    const mask = PNG.sync.read(Buffer.from(p.normal, "base64"));
    const flip = PNG.sync.read(Buffer.from(p.reflected, "base64"));
    let ink = 0,
      outside = 0,
      errors = 0,
      mirrored = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const k = (y * width + x) * 4,
          from = ((p.top + y) * ref.width + p.left + x) * 4;
        const expected = mask.data[k + 3] ? ref.data[from] : 255;
        if (!mask.data[k + 3]) outside++;
        if (expected < 180) ink++;
        if (
          png.data[k] !== expected ||
          png.data[k + 1] !== expected ||
          png.data[k + 2] !== expected ||
          png.data[k + 3] !== 255
        )
          errors++;
        if (flip.data.readUInt32BE((y * width + width - 1 - x) * 4) !== mask.data.readUInt32BE(k)) mirrored++;
      }
    assert.equal(errors, 0, pose + " changed " + errors + " pixels");
    assert.equal(mirrored, 0);
    assert.ok(ink > width * height * 0.045 && outside > width * height * 0.12, pose + " needs a silhouette");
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

test("enlargements use the registered PDF plate without changing the frame or losing annotations", async () => {
  const pose = "lecture",
    p = poseInfo(pose);
  for (const [height, detail, factor] of [
    [p.height, "auto", 1],
    [p.height + 1, "auto", 3],
    [p.height + 1, "native", 1],
    [p.height, "print", 3],
  ] as const) {
    const mark: Presenter = {...makePresenter(330, 235), height, detail, annotations: [{x: 60, y: 10, text: "교사"}]};
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc(mark))));
    const part = svg.match(/data:image\/png;base64,([a-zA-Z0-9+/=]+)/)?.[1];
    assert.ok(part);
    const image = PNG.sync.read(Buffer.from(part, "base64"));
    assert.equal(image.width, p.width * factor);
    assert.equal(image.height, p.height * factor);
    assert.match(svg, /교사/);
    near(presenterLayout(mark).width, (height * p.width) / p.height);
  }
});
