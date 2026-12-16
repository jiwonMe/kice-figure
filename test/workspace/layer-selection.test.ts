import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, type FigureSpec} from "../../src/index.js";
import {
  addLayer,
  layerLocks,
  setLayerLocks,
  lockOwner,
  orderedLayers,
  selectLayers,
  layerRange,
  canUngroup,
  editLayers,
  layerClipboard,
  pasteLayers,
  layersIn,
  sameParent,
  sharedStyle,
  hiddenLayer,
} from "../../src/workspace/layer-selection.js";
import {
  spacingLayout,
  edgeDistances,
  insideMarquee,
  snapLayerMotion,
  alignOffsets,
  alignLayers,
  layerMotion,
  unionBounds,
  markTranslation,
} from "../../src/workspace/layer-geometry.js";
import {cropElement, elementDraft, placeElement} from "../../src/workspace/layer-element.js";
import {node, type RecordNode} from "../../src/workspace/figure-path.js";

const rect = (name: string, x = 0, y = 0, width = 8) => ({
  type: "rect",
  name,
  encode: {
    update: {
      x: {value: x},
      y: {value: y},
      width: {value: width},
      height: {value: 9},
      fill: {value: "#cccccc"},
      strokeWidth: {value: 1},
    },
  },
});
const group = (marks: unknown[], x = 0, y = 0) => ({
  type: "group",
  encode: {update: {x: {value: x}, y: {value: y}}},
  marks,
});
const figure = (...marks: unknown[]) => assertFigureSchema({figureVersion: 1, page: {width: 220, height: 150}, marks});
const contents = (d: FigureSpec, scope = "") => node(d, scope).marks.map((m: RecordNode) => m.name ?? m.type);
const empty = new Set<string>();

test("batch selection preserves the order of repeated, nested and superseded picks", () => {
  const ids = ["", "0", "0.1", "0.1.1", "0.2", "0.10", "1", "10"];
  for (const a of ids) for (const b of ids) for (const c of ids) for (const d of ids) {
    const picks = [a, b, c, d];
    assert.deepEqual(orderedLayers(picks), picks.reduce<string[]>((out, id) => addLayer(out, id), []));
  }
  const siblings = Array.from({length: 1000}, (_, i) => "2." + i);
  assert.deepEqual(orderedLayers([...siblings, "0", "2", "2.9", ...siblings]), ["0", ...siblings]);
});

test("additive, range and deep selections never contain both an ancestor and its child", () => {
  const d = figure(group([rect("a"), rect("b"), rect("c")]), rect("d"), rect("e"));
  assert.deepEqual(selectLayers(d, ["0.0", "0.2", "2", "0", "0.1", "9", "0.3"]), ["2", "0.1"]);
  assert.deepEqual(addLayer(["0.2", "1"], "0.2", true), ["1"]);
  assert.deepEqual(addLayer(["0.2", "1"], "0"), ["1", "0"]);
  const rows = ["0", "0.0", "0.1", "0.2", "1", "2"];
  assert.deepEqual(layerRange("2", "0", rows), ["2", "1", "0"]);
  assert.deepEqual(layerRange("0.0", "0.2", rows), ["0.0", "0.1", "0.2"]);
  assert.deepEqual(
    layerRange(
      "0.0",
      "0.2",
      rows.filter((k) => k !== "0.1"),
    ),
    ["0.0", "0.2"],
  );
  assert.deepEqual(layerRange("1", "0.1", rows), ["0.1"]);
  assert.ok(!sameParent(["0.0", "1"]));
  const hidden = new Set(["0"]);
  assert.ok(hiddenLayer("0.0", hidden));
  assert.ok(!hiddenLayer("01.0", hidden));
  assert.deepEqual(layersIn(d, "", hidden), ["1", "2"]);
  assert.deepEqual(layersIn(d, "0", hidden), []);
  assert.equal(editLayers(d, ["0.1", "1"], hidden, "group"), undefined);
});

test("reorder runs stably, preserve invisible descendants, and reindex each nested deletion", () => {
  const d = figure(rect("a"), rect("b"), group([rect("p"), rect("q")]), rect("c"), rect("d"), rect("e"));
  const ids = ["4", "1", "2"],
    off = new Set(["2.1", "3"]);
  const up = editLayers(d, ids, off, "up")!;
  assert.deepEqual(contents(up.doc), ["a", "c", "b", "group", "e", "d"]);
  assert.deepEqual(up.ids, ["2", "3", "5"]);
  assert.deepEqual(up.hidden, new Set(["3.1", "1"]));
  const down = editLayers(up.doc, up.ids, up.hidden, "down")!;
  assert.deepEqual(down.doc, d);
  assert.deepEqual(down.hidden, off);
  assert.deepEqual(contents(editLayers(d, ids, off, "front")!.doc), ["a", "c", "e", "b", "group", "d"]);
  assert.deepEqual(contents(editLayers(d, ids, off, "back")!.doc), ["b", "group", "d", "a", "c", "e"]);
  const del = editLayers(d, ["1", "2.0", "4"], off, "delete")!;
  assert.deepEqual(contents(del.doc), ["a", "group", "c", "e"]);
  assert.deepEqual(contents(del.doc, "1"), ["q"]);
  assert.deepEqual(del.hidden, new Set(["1.0", "2"]));
  assert.deepEqual(contents(d, "2"), ["p", "q"]);
  assert.equal(editLayers(d, ["0", "1"], empty, "down"), undefined);
});

test("grouping and dissolving translated groups retains world coordinates and hidden items", () => {
  const d = figure(rect("a", 2, 4), rect("b", 42, 5), rect("c", 52, 9));
  const joined = editLayers(d, ["2", "0"], new Set(["0"]), "group")!;
  assert.deepEqual(joined.ids, ["1"]);
  assert.deepEqual(contents(joined.doc), ["b", "group"]);
  assert.deepEqual(contents(joined.doc, "1"), ["a", "c"]);
  assert.deepEqual(joined.hidden, new Set(["1.0"]));
  const wrapper = node(joined.doc, "1");
  wrapper.encode.update.x.value = 24;
  wrapper.encode.update.y.value = -2;
  assert.ok(canUngroup(wrapper));
  assert.ok(!canUngroup({...wrapper, clip: true}));
  assert.ok(!canUngroup({...wrapper, scales: []}));
  assert.ok(!canUngroup({...wrapper, marks: [{type: "rect", encode: {update: {x: {field: "x"}, y: {value: 2}}}}]}));
  const split = editLayers(joined.doc, joined.ids, new Set(["1"]), "ungroup")!;
  assert.deepEqual(split.doc, figure(rect("b", 42, 5), rect("a", 26, 2), rect("c", 76, 7)));
  assert.deepEqual(split.ids, ["1", "2"]);
  assert.deepEqual(split.hidden, new Set(["1", "2"]));
  assert.ok(!editLayers(d, ["0"], empty, "ungroup"));
});

test("duplicates and clipboard copies preserve local anchors, scope, names and hidden descendants", () => {
  const text = {
    type: "text",
    name: "title",
    anchor: {mark: "shape", at: "center"},
    encode: {update: {text: {value: "Q"}}},
  };
  const d = figure(rect("shape", 3, 4), text, group([rect("nested")]));
  const extra = editLayers(d, ["1", "0", "2"], new Set(["2.0"]), "duplicate")!;
  assert.deepEqual(extra.ids, ["3", "4", "5"]);
  assert.deepEqual(contents(extra.doc), ["shape", "title", "group", "shape_2", "title_2", "group"]);
  assert.equal(node(extra.doc, "4").anchor.mark, "shape_2");
  assert.equal(node(extra.doc, "3").encode.update.x.value, 15);
  assert.equal(node(d, "1").anchor.mark, "shape");
  assert.deepEqual(extra.hidden, new Set(["2.0", "5.0"]));
  const clip = layerClipboard(d, ["1", "0", "2"], new Set(["2.0", "0"]));
  const paste = pasteLayers(extra.doc, clip, "", 0);
  assert.equal(node(paste.doc, "6").encode.update.x.value, 3);
  assert.equal(node(paste.doc, "7").anchor.mark, "shape_3");
  assert.deepEqual(paste.hidden, ["6", "8.0"]);
  assertFigureSchema(paste.doc);
  assert.throws(() => pasteLayers(d, clip, "0"), /그룹/);
  const nested = layerClipboard(d, ["2.0"]);
  assert.equal(nested.scope, "2");
  assert.deepEqual(pasteLayers(d, nested, "2").ids, ["2.1"]);
});

test("batch moves use both rule endpoints and reject a partially data-bound mark", () => {
  const rule = {type: "rule", encode: {enter: {x: {value: 3}, y: {value: 1}, x2: {value: 20}, y2: {value: 10}}}};
  const d = figure(rule, rect("second", 40, 14));
  const drag = layerMotion(d, ["0", "1"])!;
  assert.deepEqual(
    drag(12, -1).map((q) => q[1]),
    [15, 0, 32, 9, 52, 13],
  );
  const mixed = {type: "symbol", encode: {update: {x: {scale: "a", value: 0}, y: {value: 5}}}};
  assert.equal(layerMotion({marks: [rule, mixed]}, ["0", "1"]), undefined);
  assert.equal(markTranslation(mixed, [])!(3, 4)[0][1], 9);
  assert.deepEqual(
    markTranslation({type: "group"}, [])!(7, 8).map((c) => c[1]),
    [7, 8],
  );
  assert.deepEqual(
    markTranslation({type: "circuit"}, [])!(7, 8).map((c) => c[1]),
    [7, 8],
  );
  assert.equal(layerMotion(d, []), undefined);
  const fill = sharedStyle(d, ["1"], "fill")!;
  assert.equal(fill.mixed, false);
  assert.equal(fill.write("#abcd00")[0][1], "#abcd00");
  assert.equal(sharedStyle(d, ["0", "1"], "fill"), undefined);
  const varied = figure(rect("a"), rect("b"));
  node(varied, "0").encode.update.strokeWidth.value = 3;
  const sw = sharedStyle(varied, ["0", "1"], "strokeWidth")!;
  assert.equal(sw.mixed, true);
  assert.deepEqual(sw.range, [1, 3]);
  assert.deepEqual(sw.shift(0.25, 0.1, 9).map((v) => v[1]), [3.25, 1.25]);
  assert.deepEqual(sw.shift(-10, 0.1, 9).map((v) => v[1]), [2.1, 0.1]);
  assert.deepEqual(sw.shift(10, 0.1, 9).map((v) => v[1]), [9, 7]);
  assert.deepEqual(sw.shift(0, 0.1, 9).map((v) => v[1]), [3, 1]);
  assert.deepEqual(fill.shift(5, 0, 100), []);
  node(varied, "1").encode.update.strokeWidth = {scale: "risk", field: "p"};
  assert.equal(sharedStyle(varied, ["0", "1"], "strokeWidth"), undefined);
  assert.deepEqual(
    sw.write(2).map((v) => v[1]),
    [2, 2],
  );
});

test("marquee intersection, edge alignment and equal spacing account for different item sizes", () => {
  const a = {x: 4, y: 11, w: 20, h: 15},
    b = {x: 47, y: 2, w: 16, h: 6},
    c = {x: 86, y: 32, w: 30, h: 8};
  assert.deepEqual(unionBounds([a, b, c]), {x: 4, y: 2, w: 112, h: 38});
  assert.ok(insideMarquee(a, {x: 20, y: 24, w: 10, h: 10}));
  assert.ok(!insideMarquee(a, {x: 20, y: 24, w: 10, h: 10}, true));
  assert.ok(insideMarquee(a, a, true));
  assert.deepEqual(
    alignOffsets([b, c, a], "distributeX").map((q) => q.x),
    [0, 0, 0],
  );
  assert.deepEqual(
    alignOffsets([c, {...b, x: 33}, a], "distributeX").map((q) => q.x),
    [0, 14, 0],
  );
  assert.deepEqual(
    alignOffsets([a, b, c], "top").map((q) => q.y),
    [-9, 0, -30],
  );
  assert.deepEqual(
    alignOffsets([a, b, c], "centerX").map((q) => q.x),
    [46, 5, -41],
  );
  assert.deepEqual(
    alignOffsets([a, b, c], "bottom").map((q) => q.y),
    [14, 32, 0],
  );
  const d = figure(rect("a", 4, 11), rect("b", 47, 2), rect("c", 86, 32));
  const edits = alignLayers(
    d,
    ["0", "1", "2"],
    new Map([
      ["0", a],
      ["1", b],
      ["2", c],
    ]),
    "top",
  );
  assert.deepEqual(
    edits.map((q) => q[1]),
    [4, 2, 86, 2],
  );
  assert.equal(alignLayers(d, ["0", "1"], new Map([["0", a]]), "top").length, 0);
});

test("snapping is four screen pixels, Shift locks direction and Control or Command bypasses snapping", () => {
  const a = {x: 0, y: 0, w: 10, h: 12},
    b = {x: 30, y: 30, w: 10, h: 12};
  const snap = snapLayerMotion(a, [b], 17, 19, 1);
  assert.deepEqual([snap.dx, snap.dy, snap.lines.length], [20, 18, 2]);
  assert.deepEqual(snapLayerMotion(a, [b], 17, 7, 2), {dx: 17, dy: 7, lines: []});
  const lock = snapLayerMotion(a, [b], 17, 7, 1, true);
  assert.deepEqual([lock.dx, lock.dy, lock.lines.length], [20, 0, 1]);
  assert.deepEqual(snapLayerMotion(a, [b], 17, 7, 1, true, true), {dx: 17, dy: 0, lines: []});
  assert.deepEqual(snapLayerMotion(a, [b], 18, 28, 1, false, true), {dx: 18, dy: 28, lines: []});
});

test("a layer drop follows reverse paint order, moves a block and preserves hidden descendants", () => {
  const before = figure(rect("a"), group([rect("inside")]), rect("b"), rect("c"), rect("d"));
  const off = new Set(["1.0", "3"]);
  const moved = editLayers(before, ["3", "1"], off, {target: "4", edge: "above"})!;
  assert.deepEqual(contents(moved.doc), ["a", "b", "d", "group", "c"]);
  assert.deepEqual(moved.ids, ["3", "4"]);
  assert.deepEqual(moved.hidden, new Set(["3.0", "4"]));
  const lower = editLayers(moved.doc, moved.ids, moved.hidden, {target: "0", edge: "below"})!;
  assert.deepEqual(contents(lower.doc), ["group", "c", "a", "b", "d"]);
  assert.deepEqual(lower.hidden, new Set(["0.0", "1"]));
  assert.deepEqual(contents(before), ["a", "group", "b", "c", "d"]);
  assert.equal(editLayers(before, ["2"], off, {target: "1.0", edge: "below"}), undefined);
  assert.equal(editLayers(before, ["2"], off, {target: "3", edge: "below"}), undefined);
  assert.equal(editLayers(before, ["2"], off, {target: "2", edge: "above"}), undefined);
});

test("Alt measurement uses edge gaps, projects diagonal separations and measures page margins", () => {
  const a = {x: 10, y: 15, w: 20, h: 30};
  const gaps = (b: typeof a) => edgeDistances(a, b).map((d) => Math.abs(d.start - d.end));
  assert.deepEqual(gaps({x: 36, y: 15, w: 24, h: 30}), [6]);
  assert.deepEqual(gaps({x: 0, y: 0, w: 120, h: 60}), [10, 90, 15, 15]);
  assert.deepEqual(gaps({x: -12, y: 55, w: 18, h: 20}), [4, 10]);
  assert.deepEqual(gaps(a), []);
  assert.deepEqual(
    edgeDistances(a, {x: 42, y: 50, w: 10, h: 6}).map((d) => d.guide),
    [50, 42],
  );
});

test("spacing grips keep the first item fixed with mixed sizes and reversed paint order", () => {
  const boxes = [
    {x: 58, y: 5, w: 4, h: 7},
    {x: 0, y: 0, w: 20, h: 12},
    {x: 30, y: 2, w: 18, h: 9},
  ];
  const row = spacingLayout(boxes)!;
  assert.equal(row.gap, 10);
  assert.equal(row.uniform, true);
  assert.deepEqual(row.offsets(13.5), [
    {x: 7, y: 0},
    {x: 0, y: 0},
    {x: 3.5, y: 0},
  ]);
  const column = spacingLayout(boxes.map(({x, y, w, h}, i) => ({x: y, y: x + (i ? 0 : 1), w: h, h: w})))!;
  assert(column.vertical && !column.uniform);
  assert.deepEqual(
    column.offsets(4).map((q) => q.y),
    [-13, 0, -6],
  );
  assert.equal(spacingLayout([boxes[0], boxes[0]]), undefined);
  assert.equal(spacingLayout([boxes[1], {...boxes[0], y: 37}]), undefined);
});

test("locks travel with nested layers, preserve child locks and never reach the print renderer", () => {
  const original = figure(rect("back"), group([rect("child"), rect("sibling")]), {
    type: "trajectory",
    x: 0,
    y: 0,
    arcs: [{id: "A", start: {x: 0, y: 0}, end: {x: 45, y: 0}, rise: 20}],
  });
  const frozen = setLayerLocks(original, ["1.0", "1", "2"], true);
  assert.deepEqual(compileFigure(frozen), compileFigure(original));
  assert.equal(layerLocks(original).size, 0);
  assert.equal(lockOwner("1.0", layerLocks(frozen)), "1");
  assert.equal(lockOwner("1.1", layerLocks(frozen)), "1");
  assert.equal(lockOwner("0", layerLocks(frozen)), "");
  const moved = editLayers(frozen, ["0"], empty, "front")!.doc;
  assert.deepEqual([...layerLocks(moved)], ["0", "0.0", "1"]);
  const partial = setLayerLocks(moved, ["0"], false);
  assert.equal(lockOwner("0.0", layerLocks(partial)), "0.0");
  assert.equal(lockOwner("0.1", layerLocks(partial)), "");
  assert.equal(layerLocks(setLayerLocks(partial, [...layerLocks(partial)], false)).size, 0);
  assert.throws(() => figure({...rect("bad"), locked: "yes"}));
});

test("drag copies use a signed two-axis offset across groups and preserve sibling names and visibility", () => {
  const original = figure(group([rect("body", 42, 12), rect("rim", 80, 31)]), rect("other", 58, 14));
  const offset = {x: -26.25, y: 8};
  const move = editLayers(original, ["0.1", "1"], new Set(["0.1"]), "duplicate", offset)!;
  assert.deepEqual(move.ids, ["0.2", "2"]);
  assert.deepEqual([...move.hidden], ["0.1", "0.2"]);
  assert.equal(node(move.doc, "0.2").encode.update.x.value, 53.75);
  assert.equal(node(move.doc, "0.2").encode.update.y.value, 39);
  assert.equal(node(move.doc, "2").encode.update.x.value, 31.75);
  const fragment = layerClipboard(original, ["0.0", "0.1"]);
  const paste = pasteLayers(original, fragment, "0", offset);
  assert.equal(node(paste.doc, "0.2").encode.update.x.value, 15.75);
  assert.equal(node(paste.doc, "0.2").name, "body_2");
  assert.equal(node(original, "0.0").encode.update.x.value, 42);
  assertFigureSchema(move.doc);
  assertFigureSchema(paste.doc);
});

test("a reusable element keeps selected branches, omits hidden siblings and positions real copies by their centre", () => {
  const source = figure(group([rect("a", 10, 30), rect("b", 27, 30)], 101, 31), rect("other", 90, 0), rect("outside"));
  const draft = elementDraft(source, ["0", "1"], new Set(["0.1"]));
  assert.deepEqual(contents(draft, "0"), ["group", "other"]);
  assert.deepEqual(contents(draft, "0.0"), ["a"]);
  assert.throws(() => elementDraft(source, ["0.1"], new Set(["0"])));
  const file = cropElement(draft, {x: 90, y: 0, w: 29, h: 70});
  assert.deepEqual(file.page, {width: 41, height: 82});
  assert.deepEqual(node(file, "0").encode.update.x, {value: 6});
  assert.equal(node(file, "0.0").encode.update.x.value, 11);
  const placed = placeElement(source, file, {x: 50, y: 70});
  assert.deepEqual(placed.ids, ["3"]);
  assert.equal(node(placed.doc, "3").encode.update.x.value, 35.5);
  assert.equal(node(placed.doc, "3").encode.update.y.value, 35);
  node(placed.doc, "3.0.0").name = "renamed";
  assert.equal(node(source, "0.0").name, "a");
  assert.equal(node(file, "0.0.0").name, "a");
  assertFigureSchema(placed.doc);
});

test("a single science element keeps its native type even when selected deep in a group", () => {
  const motion = {
    type: "trajectory",
    x: -3,
    y: 48,
    arcs: [{id: "A", start: {x: 0, y: 0}, end: {x: 50, y: 0}, rise: 25}],
  };
  const source = figure(group([motion], 100, 91));
  const file = cropElement(elementDraft(source, ["0.0"], empty), {x: -3, y: 23, w: 50, h: 25});
  assert.equal(node(file, "0").type, "trajectory");
  const placed = placeElement(figure(), file, {x: 70, y: 50});
  assert.equal(node(placed.doc, "0").x, 45);
  assert.equal(node(placed.doc, "0").y, 62.5);
  compileFigure(placed.doc);
});
