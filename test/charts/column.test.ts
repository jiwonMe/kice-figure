import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {Path} from "../../src/workspace/figure-path.js";
import type {ColumnChartMark as Chart} from "../../src/charts/column-types.js";
import {dockColumnKey, orderColumnKey, keyTarget} from "../../src/charts/column-key.js";
import {placeColumnKey} from "../../src/workspace/chart-panels.js";
import {makeShareColumn} from "../../src/charts/column-share.js";
import {columnScale, columnLayout, columnValues} from "../../src/charts/column-geometry.js";
import {
  addColumn,
  columnSheet,
  makeColumn,
  removeColumnPart,
  readColumnTable,
  fitColumnDomain,
  showColumnLegend,
  columnDefaults,
  draftColumns,
  pickColumn,
  columnInput,
  columnBreak,
  arrangeColumns,
  resizeColumnPlot,
  setColumnValue,
} from "../../src/charts/column-edit.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";

const validate = (m: Chart) =>
  compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 640, height: 420}, marks: [m]}));
const blank = () => draftColumns(100, 72, 300, 200, 16, 1, {...columnDefaults, divisions: 5});
const matrix = (m: Chart) => m.groups.map((g) => g.values.map((c) => c.value));
test("an empty chart is drawn in any direction and painted by the nearest bar, with locked drag and independent snap modes", () => {
  const m = blank();
  assert.deepEqual(matrix(m), [[0], [0], [0]]);
  assert.deepEqual([m.x, m.y, m.width, m.height], [100, 272, 300, 200]);
  assert.deepEqual(draftColumns(400, 272, -300, -200, 16, 1, {...columnDefaults, divisions: 5}), m);
  const box = draftColumns(300, 250, 150, 50, 12, 1, columnDefaults, true, true);
  assert.deepEqual([box.x, box.y, box.width, box.height], [150, 400, 300, 300]);
  assert.equal(pickColumn(m, {x: 330, y: -10}), undefined);
  const hit = pickColumn(m, {x: 65, y: -103.5})!;
  assert.equal(hit.value, 52);
  assert.equal(pickColumn(m, {x: 255, y: -121}, undefined, false, false, hit)?.i, 0);
  assert.equal(pickColumn(m, {x: 255, y: -101}, undefined, true)?.value, 60);
  assert.equal(pickColumn(m, {x: 255, y: -103.5}, undefined, false, true)?.value, 51.75);
  assert.equal(columnLayout({...m, divisions: 0}).ticks.length, 0);
  assert.equal(columnLayout({...m, ticks: [{at: 12}, {at: 51}]}).ticks.length, 2);
  assert.equal(columnInput({...m, ticks: [{at: 12}, {at: 51}]}, 0, 0, 122, true), 51);
  assert(m.groups[0].values[0].value === 0);
  const moved = setColumnValue({...m, max: 160}, 0, 0, 60);
  const l = columnLayout(moved);
  assert.equal(columnInput(moved, 0, 0, l.level(60) - 20, false, false, l, true), 44);
  const pins = drawingAnchors(hit.mark);
  assert.deepEqual(
    pins.find((q) => q.name === "막대 끝"),
    {x: 50, y: -104, name: "막대 끝", key: undefined},
  );
  validate(hit.mark);
});
test("groups and signed stacks share one layout and preserve cell values when flipped", async () => {
  const m = readColumnTable(blank(), "장소\tA\tB\tC\tD\r\n서울\t44\t-17\t81\t-8\r\n부산\t5\t0\t8\t33\r\n");
  const q = arrangeColumns(m, "stacked", true);
  assert.deepEqual(matrix(q), matrix(m));
  assert.equal(q.max, 130);
  assert.equal(q.min, -25);
  assert.deepEqual(
    columnValues(q)[0].map((c) => [c.start, c.end]),
    [
      [0, 44],
      [0, -17],
      [44, 125],
      [-17, -25],
    ],
  );
  const l = columnLayout(q);
  assert(l.groups[0].u > l.groups[1].u);
  assert.equal(l.bars[2].foot.x, l.bars[0].at.x);
  assert.equal(l.bars[1].at.x, l.bars[3].foot.x);
  assert.equal(l.bars[1].x, l.bars[1].at.x);
  assert.equal(columnInput(q, 0, 2, l.level(71), false, true), 27);
  assert.equal(columnInput(q, 0, 0, l.level(88), false, true), 49);
  assert.equal(columnInput(q, 0, 3, l.level(-23), false, true), -6);
  const hit = pickColumn(q, {x: l.level(77), y: -l.groups[1].u}, 3, false, true)!;
  assert.equal(hit.j, 3);
  assert.equal(hit.value, 64);
  const next = resizeColumnPlot(showColumnLegend({...q, barWidth: 12, gap: 4}), 600, 300);
  assert.equal(next.barWidth, 18);
  assert.equal(next.legend!.x, 624);
  assert.deepEqual(matrix(next), matrix(m));
  const svg = await renderSVG(validate(next));
  assert(!svg.includes("NaN"));
});
test("omitted intervals are invertible on both sides, with separate wave knockouts on intersecting columns", async () => {
  const m = readColumnTable(blank(), "작음\t4\n중간\t5\n큼\t22000");
  m.max = 35000;
  m.ticks = [{at: 0}, {at: 5}, {at: 8000}, {at: 22000}];
  m.cut = {low: 6.5, high: 8500, at: 0.3, span: "bars"};
  const l = columnLayout(m);
  assert.equal(l.breaks.length, 2);
  assert.deepEqual(
    l.ticks.map((t) => t.t.at),
    [0, 5, 22000],
  );
  for (const v of [0, 0.1, 4.47, 6.5, 8500, 22000, 35000]) assert.equal(l.invert(l.level(v), v >= 8500), v);
  assert.equal(l.level(6.5), l.level(8500));
  assert(columnInput(m, 0, 0, l.level(4.75)) > 4);
  const q = setColumnValue(m, 0, 0, 300);
  assert(!q.cut);
  assert.equal(m.groups[0].values[0].value, 4);
  const cut = columnBreak(q);
  assert(cut.low > 300 && cut.high < 22000);
  assert.throws(() => columnScale({...q, cut: {...cut, high: cut.low}}), /생략/);
  m.cut.span = "plot";
  assert.equal(columnLayout(m).breaks.length, 1);
  assert(!(await renderSVG(validate(m))).includes("NaN"));
});
test("sheet paste grows without overwriting the first numeric series, undo sources stay immutable and input errors are atomic", () => {
  const original = makeColumn(155, 132),
    before = structuredClone(original);
  const m = readColumnTable(original, "12\t-3\n55\t8\n1,500\t−6");
  assert.deepEqual(matrix(m), [
    [12, -3],
    [55, 8],
    [1500, -6],
  ]);
  assert.equal(m.groups[0].label!.text, "A");
  assert.equal(m.min, -6);
  assert.equal(m.max, 1500);
  const sheet = columnSheet(m, ["marks", 1]);
  const [[[a, b], q]] = sheet.write({row: 2, col: 2}, [
    ["37", "90"],
    ["17", "88"],
  ]);
  assert.deepEqual([a, b], ["marks", 1]);
  assert.deepEqual(matrix(q as Chart), [
    [12, -3, 0],
    [55, 8, 0],
    [1500, 37, 90],
    [0, 17, 88],
  ]);
  assert.throws(() => sheet.write({row: 1, col: 2}, [["13"], ["수치"]]), /C3/);
  assert.throws(() => readColumnTable(m, "시료\t1\n다른 시료\t2\t3"), /열 수/);
  assert.throws(() => readColumnTable(m, "\t봄\t가을\n서울\t24\txx"), /C2/);
  assert.throws(() => sheet.write({row: 4096, col: 2}, [["12"]]), /4096/);
  assert.equal(m.groups.length, 3);
  assert.deepEqual(original, before);
  assert.deepEqual(matrix(removeColumnPart(m, "series:0")), [[-3], [8], [-6]]);
  assert.equal(addColumn(m, "group").groups.length, 4);
  assert.equal(fitColumnDomain(blank(), true).max, 1);
  validate(q as Chart);
});
test("labels and pattern fills belong to distinct native cells, categories, series and legend entries", async () => {
  const m = showColumnLegend(blank());
  m.groups[0].values[0].value = 48;
  m.groups[1].values[0].value = 48;
  m.groups[1].values[0].label = {text: "표본"};
  m.groups[1].values[0].pattern = {kind: "hatch", spacing: 6};
  m.series[0].pattern = {kind: "dots", spacing: 5};
  m.valueTitle = {text: "밀도"};
  const sources = new Map<string, Path>();
  compileFigureInput({figureVersion: 1, marks: [m]}, new Map(), sources);
  const paths = Array.from(sources.values(), (p) => p.slice(2).join("."));
  for (const k of [
    "ticks.2.label.text",
    "groups.0.values.0.value",
    "groups.1.values.0.label.text",
    "groups.0.label.text",
    "series.0.label.text",
    "valueTitle.text",
  ])
    assert(paths.includes(k), k);
  const svg = await renderSVG(validate(m));
  assert(svg.includes("clipPath"));
  assert(!svg.includes("<image"));
  assert.throws(() => validate({...m, series: []}));
  assert.throws(() => validate({...m, series: [...m.series, ...m.series]}), /계열/);
  assert.throws(() => validate({...m, max: -1}), /최댓값/);
  assert.throws(() => validate({...m, groups: [{values: [{value: 0}, {value: 2}]}]}), /개수|막대 수/);
});
test("a multi-column legend keeps series identity through reverse order, reorder, resize and deletion", async () => {
  const source = makeShareColumn(300, 220, 1);
  const m = dockColumnKey(source, "bottom");
  const l = columnLayout(m).legend!;
  assert.equal(l.columns, 4);
  assert.equal(l.width, m.width);
  const target = l.entries[2];
  const order = orderColumnKey(l, 0, keyTarget(l, target.anchor.x, target.anchor.y))!;
  assert.deepEqual(order, ["S2", "S3", "S1", "S4"]);
  const q = {...m, legend: {...m.legend!, order, reverse: true, columns: 2}};
  const moved = columnLayout(q).legend!;
  assert.deepEqual(
    moved.entries.map((e) => e.j),
    [3, 0, 2, 1],
  );
  for (const e of moved.entries) assert.equal(e.style.fill, source.series[e.j].fill);
  assert.equal(moved.entries[1].x, moved.entries[3].x);
  assert.equal(moved.entries[0].y, moved.entries[1].y);
  assert.deepEqual(q.groups, source.groups);
  const after = removeColumnPart(q, "series:1");
  assert.deepEqual(after.legend?.order, ["S3", "S1", "S4"]);
  const extra = addColumn(after, "series");
  assert.equal(new Set(columnLayout(extra).legend!.order).size, 4);
  assert.equal(dockColumnKey(m, "right").legend!.columns, 1);
  const svg = await renderSVG(validate(extra));
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
test("a long final category can span the legend without pushing the first row apart", () => {
  const m = dockColumnKey(makeShareColumn(300, 220, 1), "bottom");
  const long = addColumn(m, "series");
  long.series[4].label = {text: "신·재생 및 기타"};
  const l = columnLayout(long).legend!;
  assert.equal(l.columns, 4);
  assert.ok(l.entries[4].y > l.entries[1].y);
  assert.ok(l.entries[4].anchor.x + l.entries[4].lw / 2 <= l.x + l.width);
  assert.equal(l.width, m.width);
});
test("docking a legend fits the whole chart on paper and keeps local coordinates in a group", () => {
  const source = makeShareColumn(599, 333, 1.5);
  const page = {width: 660, height: 353};
  for (const side of ["bottom", "right"] as const) {
    const grouped = placeColumnKey(source, side);
    assert.deepEqual([grouped.x, grouped.y, grouped.width], [source.x, source.y, source.width]);
    const q = placeColumnKey(source, side, page);
    const key = columnLayout(q).legend!;
    assert(q.y - q.height >= 0);
    assert(q.x + q.width <= page.width);
    assert(q.x + key.x >= 0 && q.x + key.x + key.width <= page.width);
    assert(q.y + key.y >= 0 && q.y + key.y + key.height <= page.height);
    assert.deepEqual(
      q.groups.map((g) => g.values.map((v) => v.value)),
      source.groups.map((g) => g.values.map((v) => v.value)),
    );
  }
});
test("category separators follow the visible order, including crossed and coincident groups", async () => {
  const source = blank();
  assert.deepEqual(columnLayout(source).separators, []);
  const groups = [0.75, 0.5, 0.25, 0.5].map((at) => ({...source.groups[0], at}));
  const m = {...source, groups, categoryTickLength: 7};
  const v = columnLayout(m);
  assert.deepEqual(
    v.separators.map((t) => [t.b.x, t.b.y]),
    [
      [112.5, -7],
      [187.5, -7],
    ],
  );
  const h = columnLayout({...m, horizontal: true});
  assert.deepEqual(
    h.separators.map((t) => [t.b.x, t.b.y]),
    [
      [7, -75],
      [7, -125],
    ],
  );
  assert.equal(columnLayout({...m, categoryTickLength: 320}).separators[0].length, m.height);
  assert.doesNotMatch(await renderSVG(validate(m)), /NaN|Infinity/);
});
