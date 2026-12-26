import assert from "node:assert/strict";
import test from "node:test";
import {
  assertFigureSchema,
  compileFigure,
  renderSVG,
  type FigureMark,
  type FigureSpec,
  type ExamPaperMark,
} from "../../src/index.js";
import {examPaper} from "../../src/diagrams/exam-paper.js";
import {
  classroomBoard,
  makeExamPaper,
  moveBinding,
  paperBinding,
  removeExamPaperPart,
  resizePaper,
} from "../../src/diagrams/exam-paper-edit.js";
import {paperLayout} from "../../src/diagrams/exam-paper-geometry.js";
import {paperAround, insertPaper} from "../../src/workspace/paper-group.js";
import {editLayers} from "../../src/workspace/layer-selection.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";

const page = {width: 660, height: 353};
const paper = makeExamPaper(330, 176);
const doc = (marks: FigureMark[]): FigureSpec => ({figureVersion: 1, page, marks});

test("a title row respects the binding, rules, and corner radius and leaves with the title", async () => {
  const sheet = {
    ...paper,
    title: "〈충청 지방 답사 계획서〉",
    header: {height: 42, fill: "#e4e4e4"},
    ruling: "grid" as const,
  };
  for (const mode of ["plain", "wire", "clip", "fold", "board", "ring"] as const) {
    const m = {...paperBinding(sheet, mode), edge: "top" as const};
    const q = paperLayout(m);
    const h = q.header!;
    assert.equal(h.height, 42);
    assert(h.left >= 0 && h.right <= m.width);
    if (mode !== "plain") assert(h.top > 0);
    assert(h.bottom <= m.height);
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc([m]))));
    assert(!/NaN|Infinity/.test(svg));
    assert.match(svg, /#e4e4e4/);
  }
  const tiny = paperLayout({...sheet, binding: "plain", corner: 40, height: 36}).header!;
  assert.equal(tiny.bottom, 18);
  assert.equal(removeExamPaperPart(sheet, "title").header, undefined);
  assert(!paperLayout({...sheet, title: ""}).header);
  assert.throws(() => assertFigureSchema(doc([{...sheet, header: {height: -1}}])));
});
test("last-ring margin is independent of wire size and bounded when paper is resized", () => {
  const binding = {...paperBinding(paper, "ring"), rings: 12, ringInset: 42, size: 21};
  const q = paperLayout(binding);
  assert.equal(q.inset, 42);
  assert.ok(Math.abs(q.inset + q.spacing * (q.rings - 1) - (q.w - 42)) < 0.001);
  assert.equal(q.diameter, 21);
  assert.equal(paperBinding(binding, "clip").ringInset, undefined);
  const small = paperLayout({...binding, width: 28});
  assert.ok(small.spacing > 0 && small.inset < 14);
});
test("page decorations are local editable vectors on each side of the page", async () => {
  const marks: ExamPaperMark[] = [];
  for (const mode of ["plain", "wire", "ring", "clip", "fold", "board"] as const) {
    for (const edge of ["top", "bottom", "left", "right"] as const) {
      const m = {...paperBinding(paper, mode), edge, rings: 4};
      const q = paperLayout(m);
      const inside = q.xy(q.across * 0.3, q.depth * 0.25);
      assert.ok(inside.x > 0 && inside.y > 0 && inside.x < m.width && inside.y < m.height);
      const layer = examPaper(m);
      assert.ok(layer.marks?.length);
      assert.ok(layer.marks.every((m) => m.type === "path" || m.type === "symbol"));
      marks.push(m);
    }
  }
  const svg = await renderSVG(
    compileFigure(assertFigureSchema(doc([...marks, {...paper, title: "〈보 기〉", ruling: "grid", pitch: 20}]))),
  );
  assert.doesNotMatch(svg, /NaN|Infinity|<image/);
  assert.match(svg, /보 기/);
  assert.equal(drawingAnchors(paper).length, 9);
  assert.equal(paperLayout({...paper, width: 5, height: 9, corner: 30}).corner, 2.5);
  assert.ok(examPaper({...paper, pitch: 0.001, ruling: "grid"}).marks!.length < 400);
});
test("paper controls preserve the opposite edge, aspect, centre or snapped clip as requested", () => {
  const a = resizePaper(paper, "left", 35, 0);
  assert.equal(a.width + a.x, paper.width + paper.x);
  const b = resizePaper(paper, "right", 78, 0, true, true);
  assert.equal(b.x + b.width / 2, 330);
  assert.ok(Math.abs(b.y + b.height / 2 - 176) < 0.001);
  assert.ok(Math.abs(b.width / b.height - paper.width / paper.height) < 0.001);
  const c = moveBinding(paper, paper.width * 0.33, paper.height - 3);
  assert.equal(c.edge, "bottom");
  assert.equal(c.at, 0.33);
  assert.equal(moveBinding(paper, paper.width * 0.33, paper.height - 3, true).at, 0.25);
  const bare = removeExamPaperPart(paper, "binding");
  assert.equal(paperLayout(bare).binding, "plain");
  assert.equal(bare.pages, paper.pages);
  assert.equal(paperBinding({...bare, title: "자료"}, "wire").edge, "left");
  for (const p of [{rings: 1}, {pages: 2.5}, {size: -3}, {titleAt: 1.1}, {pitch: 0}])
    assert.throws(() => assertFigureSchema(doc([{...paper, ...p}])));
});

test("wrapping a selection keeps nested coordinates, sibling order, visibility, undo data and layout scopes", () => {
  const rect = (x: number): FigureMark => ({
    type: "rect",
    encode: {update: {x: {value: x}, y: {value: 70}, width: {value: 35}, height: {value: 25}}},
  });
  const layers = [rect(80), rect(130), rect(170)];
  const source = doc([{type: "group", encode: {update: {x: {value: 23}, y: {value: 20}}}, marks: layers}]);
  const hidden = new Set(["0.1"]);
  const bounds = new Map([
    ["0.0", {x: 103, y: 90, w: 35, h: 25}],
    ["0.2", {x: 193, y: 90, w: 35, h: 25}],
  ]);
  const group = paperAround(source, ["0.2", "0.0"], hidden, bounds)!()!;
  assert.deepEqual(group.ids, ["0.1.0"]);
  assert.deepEqual(group.hidden, new Set(["0.0"]));
  const parent = group.doc.marks![0];
  assert.equal(parent.type, "group");
  if (parent.type !== "group") return;
  const holder = parent.marks![1];
  assert.equal(holder.type, "group");
  if (holder.type !== "group") return;
  assert.deepEqual(holder.marks!.slice(1), [layers[0], layers[2]]);
  const bg = holder.marks![0];
  assert.equal(bg.type, "examPaper");
  if (bg.type !== "examPaper") return;
  assert.equal(bg.x, 65);
  assert.equal(bg.y, 24);
  assert.equal(bg.width, 155);
  assert.deepEqual(source.marks![0].type === "group" && source.marks![0].marks, layers);
  assert.deepEqual(hidden, new Set(["0.1"]));
  assert.equal(paperAround(source, ["0.0", "0.1"], hidden, bounds), undefined);
  assert.equal(paperAround(source, ["0.0", "0"], hidden, bounds), undefined);
  assert.doesNotThrow(() => compileFigure(group.doc));
  const undone = editLayers(group.doc, ["0.1"], group.hidden, "ungroup")!;
  assert.deepEqual(undone.ids, ["0.1", "0.2", "0.3"]);
  const one = paperAround(source, ["0.0"], hidden, bounds)!()!;
  assert.deepEqual(one.ids, ["0.0.0"]);
  const inserted = insertPaper(source, paper, hidden);
  assert.deepEqual(inserted.hidden, new Set(["1.1"]));
  assert.equal(inserted.doc.marks?.[0].type, "examPaper");
});
test("classroom frames reserve their roller and tray with editable headers inside the writing surface", async () => {
  for (const style of ["monitor", "whiteboard", "screen", "frame"] as const) {
    const board = classroomBoard(paper, style);
    assert.equal(board.binding, "board");
    assert.equal(board.pages, 1);
    for (const pull of ["loop", "bar", "ring"] as const) {
      for (const [width, height] of [
        [660, 320],
        [39, 25],
      ]) {
        const panel = {
          ...board,
          screenPull: pull,
          roller: 12,
          width,
          height,
          x: 0,
          y: 0,
          title: "자료",
          header: {},
          ruling: "grid" as const,
        };
        const {board: face, header} = paperLayout(panel);
        assert.ok(face && header);
        assert.ok(header.left >= face.inset && header.right <= width - face.inset);
        assert.ok(header.top >= face.top && header.bottom <= height - face.bottom + 1e-6);
        const svg = await renderSVG(compileFigure(assertFigureSchema(doc([panel]))));
        assert.doesNotMatch(svg, /NaN|Infinity|<image\b|base64/);
        if (style === "screen") assert.match(svg, /linearGradient/);
        for (const next of [paperBinding(panel, "clip"), removeExamPaperPart(panel, "binding")]) {
          assert.equal(next.boardStyle, undefined);
          assert.equal(next.screenPull, undefined);
          assert.equal(next.roller, undefined);
        }
      }
    }
  }
  assert.throws(() => assertFigureSchema(doc([{...paper, roller: 0}])));
});
test("the 2028 interactive display keeps its rounded rim and tray inside the page", async () => {
  for (const [width, height] of [
    [430, 140],
    [39, 25],
  ]) {
    const panel = {...classroomBoard(paper, "panel"), x: 0, y: 0, width, height, title: "자료", header: {}};
    const {board: face, header} = paperLayout(panel);
    assert.ok(face && header);
    assert.ok(header.left >= face.inset && header.bottom <= height - face.bottom + 1e-6);
    const svg = await renderSVG(compileFigure(assertFigureSchema(doc([panel]))));
    assert.doesNotMatch(svg, /NaN|Infinity|<image\b/);
  }
  assert.equal(paperBinding(classroomBoard(paper, "panel"), "wire").boardStyle, undefined);
});
