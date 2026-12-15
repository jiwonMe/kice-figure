import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {columnLayout, columnValues} from "../../src/charts/column-geometry.js";
import {
  arrangeColumns,
  columnSheet,
  moveShareEdges,
  readColumnTable,
  setColumnValue,
} from "../../src/charts/column-edit.js";
import {makeShareColumn, rowTotal, setPercent, shareEdges, shiftShares} from "../../src/charts/column-share.js";
import type {ColumnValue, ColumnChartMark as Chart} from "../../src/charts/column-types.js";
import {captionElbow, labelBox, labelElbow} from "../../src/graphics/diagram-label.js";
const chart = () => makeShareColumn(320, 210);
const numbers = (cells: ColumnValue[]) => cells.map((c) => c.value);
const first = (m: Chart) => m.groups[0].values;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, a + " vs " + b);
test("100% shares preserve source units, fixed axes and per-cell ink on paste", async () => {
  const m = chart();
  first(m)[0].fill = "#cccccc";
  const next = readColumnTable(m, "지역\t농림\t광공업\t서비스업\n갑\t12\t24\t84\n을\t30%\t20 ％\t50%");
  assert.deepEqual(numbers(first(next)), [12, 24, 84]);
  assert.deepEqual(numbers(first(m)), [47, 17, 10, 26]);
  assert.equal(first(next)[0].fill, "#cccccc");
  assert.deepEqual(
    columnValues(next).map((row) => row.map((cell) => cell.end)),
    [
      [10, 30, 100],
      [30, 50, 100],
    ],
  );
  assert.equal(next.max, 100);
  assert.equal(columnLayout(next).groups[0].bars[2].label.value, "70%");
  const [[, q]] = columnSheet(next, ["marks", 0]).write({row: 0, col: 1}, [["25%", "25%", "50%"]]);
  assert.deepEqual(numbers(first(q as Chart)), [25, 25, 50]);
  assert.throws(() => readColumnTable({...next, mode: "grouped"}, "농업\t18%"), /숫자/);
  assert.throws(() => readColumnTable(m, "농업\t-40\t17"), /0 이상/);
  const spec = compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 640, height: 420}, marks: [next]}));
  assert.match(await renderSVG(spec), /70%/);
});
test("Boundary, last piece, contiguous multi-selection and tick snapping obey the same row total", () => {
  const m = chart();
  assert.deepEqual(numbers(moveShareEdges(m, 0, [0], 36)), [57, 7, 10, 26]);
  assert.deepEqual(numbers(moveShareEdges(m, 0, [1, 0], -36)), [37, 17, 20, 26]);
  assert.deepEqual(numbers(moveShareEdges(m, 0, [2, 3], 36)), [47, 17, 20, 16]);
  assert.deepEqual(numbers(moveShareEdges(m, 0, [3], 36)), [47, 17, 20, 16]);
  assert.deepEqual(numbers(moveShareEdges(m, 0, [0], 40, true)), [60, 4, 10, 26]);
  close(moveShareEdges(m, 0, [0], 0.9, false, true)[0].value, 47.25);
  const a = first(m).map((c) => ({...c, value: c.value * 3}));
  assert.deepEqual(numbers(shiftShares(a, [0, 2], -5)), [126, 66, 15, 93]);
  assert.deepEqual(numbers(shiftShares(a, [0, 1], 80)), [171, 51, 0, 78]);
  assert.deepEqual(numbers(first(m)), [47, 17, 10, 26]);
});
test("Typed shares redistribute the remainder, an empty row can be started by dragging", () => {
  const m = readColumnTable(chart(), "갑\t2\t3\t5\n을\t0\t0\t0");
  const q = setPercent(m, 0, 0, 60);
  assert.deepEqual(numbers(first(q)), [6, 1.5, 2.5]);
  assert.equal(rowTotal(first(q)), 10);
  assert.deepEqual(numbers(first(setPercent(setPercent(m, 0, 0, 100), 0, 0, 30))), [3, 3.5, 3.5]);
  assert.deepEqual(numbers(moveShareEdges(m, 1, [1], 72)), [0, 20, 80]);
  assert.equal(rowTotal(m.groups[1].values), 0);
  assert.throws(() => setPercent(m, 0, 1, 101), /0에서 100/);
  assert.throws(() => setColumnValue(m, 0, 1, -1), /0 이상/);
  const cut = {...m, cut: {low: 26, high: 39, at: 0.3}};
  assert.equal(setPercent(cut, 0, 0, 30).cut, undefined);
  assert.ok(cut.cut);
});
test("Thin percentages keep reading order outside bars while explicit labels stay put", () => {
  const m = readColumnTable(chart(), "을\t1\t1\t97\t1");
  const q = columnLayout(m).groups[0].bars;
  assert.ok(q[0].label.offset.y < 0);
  assert.ok(q[1].label.offset.y < 0);
  assert.ok(q[0].center.x + q[0].label.offset.x + 12 < q[1].center.x + q[1].label.offset.x);
  close(q[2].label.offset.y, 0);
  first(m)[0].label = {text: "A", dy: -32, leader: true, leaderPath: "yFirst"};
  const r = columnLayout(arrangeColumns(m, "percent", false)).groups[0].bars;
  assert.equal(r[0].label.offset.x, 0);
  assert.ok(r[1].label.offset.x > 0);
  assert.equal(arrangeColumns({...m, valueTitle: {text: "산업별 비중"}}, "stacked").valueTitle?.text, "산업별 비중");
});
test("Orthogonal callouts stop before the actual text box even when one leg disappears", () => {
  const at = {x: 8, y: 4},
    b = labelBox({text: "가", dx: 50, dy: -60}, at, 16);
  const pts = labelElbow(at, b, "yFirst", 2);
  assert.deepEqual(pts.slice(0, 2), [
    {x: 8, y: 2},
    {x: 8, y: -56},
  ]);
  assert.ok(pts[2].x < b.x - b.width / 2);
  assert.equal(labelElbow(at, b, "xFirst")[1].x, b.x);
  const direct = labelElbow(at, labelBox({text: "수리업", dx: 1, dy: 30}, at, 14), "yFirst");
  assert.equal(direct.length, 2);
  assert.equal(direct[1].x, 8);
  assert.deepEqual(labelElbow(at, labelBox({text: "겹침"}, at, 14), "yFirst"), []);
});

test("A name placed outside a bar follows its width, direction and text until explicitly moved", () => {
  const m = chart(),
    cell = first(m)[0];
  cell.label = {text: "전기 장비", leader: true, leaderPath: "yFirst"};
  cell.labelSide = "before";
  const at = (q: Chart) => columnLayout(q).groups[0].bars[0].label.offset;
  const old = at(m);
  close(at({...m, barWidth: m.barWidth! + 22}).y, old.y - 11);
  const q = arrangeColumns(m, "percent", false);
  assert.equal(first(q)[0].label?.leaderPath, "xFirst");
  assert.equal(cell.label.leaderPath, "yFirst");
  assert.ok(at(q).x < 0);
  cell.label.text = "기타 기계 및 장비";
  assert.ok(at(m).x > old.x);
});
test("a hooked label can target a shorter line and avoids crossing a longer line when moved", () => {
  const at = {x: 200, y: 130};
  const label = {
    text: "화학 물질 및 화학 제품\n(의약품 제외)",
    fontSize: 16,
    leading: 20,
    align: "left" as const,
    dx: -110,
    dy: -52,
    leaderPath: "yFirst" as const,
    leaderLine: 2,
    leaderGap: 8,
  };
  const geometry = (value: typeof label) => captionElbow(value, at, labelBox(value, at, 16));
  const hook = geometry(label);
  assert.equal(hook.length, 3);
  assert.deepEqual(hook[0], {x: 200, y: 122});
  assert.equal(hook[2].y, 88);
  assert.ok(hook[2].x < geometry({...label, leaderLine: 1})[2].x);
  const blocked = {...label, dx: -50, dy: 52};
  assert.deepEqual(geometry(blocked), geometry({...blocked, leaderLine: 0}));
  assert.deepEqual(geometry({...label, leaderLine: 8}), geometry({...label, leaderLine: 0}));
});
test("one handle between visible shares skips empty industries, even through a multi-selection", () => {
  const m = readColumnTable(chart(), "갑\t0\t12\t0\t0\t19\t0\t69\t0");
  const edges = shareEdges(first(m));
  assert.deepEqual(edges.get(1), {left: 1, right: 4, indices: [1, 2, 3]});
  assert.equal(edges.get(6), edges.get(4));
  const move = (...js: number[]) =>
    numbers(
      moveShareEdges(
        m,
        0,
        js.flatMap((j) => edges.get(j)!.indices),
        36,
      ),
    );
  assert.deepEqual(move(1), [0, 22, 0, 0, 9, 0, 69, 0]);
  assert.deepEqual(move(6), [0, 12, 0, 0, 29, 0, 59, 0]);
  assert.deepEqual(move(1, 4), [0, 22, 0, 0, 19, 0, 59, 0]);
  assert.equal(shareEdges([{value: 0}]).size, 0);
  assert.deepEqual(shareEdges([{value: 0}, {value: 100}]).get(1)?.indices, [0]);
});
