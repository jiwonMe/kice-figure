import assert from "node:assert/strict";
import {test} from "node:test";
import {objectTurn} from "../../src/assistant/objects.js";
import {measurement} from "../../src/authoring/custom/examples.js";
import {observationInput, observationGrid} from "../../src/authoring/custom/observations.js";
import {linkedObject, isLinked, retune} from "../../src/authoring/custom/object.js";
import {signalKeys} from "../../src/charts/signal-legend.js";
import {signalPart, removeSignalPart} from "../../src/charts/signal-edit.js";
import {compileFigureAsync, renderSVG} from "../../src/index.js";
import type {FigureSpec} from "../../src/types.js";

const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
test("an observation request shares its matrix with the printed table, graph and inspector", async () => {
  const action = objectTurn({
    doc: blank,
    scope: {},
    task: "측정값 표와 그래프를 그려 줘. 1, 2, 3분의 기온은 각각 20, 30, 40℃. 2분에 해당하는 칸은 ㉠.",
  })!;
  assert.equal(action.request.mode, "values");
  const doc = action.apply(
    JSON.stringify({
      values: {
        data: [
          [1, 20],
          [2, 30],
          [3, 40],
        ],
        mask: "B2",
      },
    }),
  )!.doc;
  const group = doc.marks![0];
  assert(isLinked(group));
  const [table, graph] = group.marks;
  assert(table.type === "table" && graph.type === "signalPlot" && graph.series[0].kind === "curve");
  assert.deepEqual(table.rows![2].cells[1], {text: "㉠"});
  assert.equal(graph.series[0].knots[1].y, 30);
  const info = observationGrid(group.parameters.spec, "mask", "mask")!;
  assert.equal(info.matrix[1][1], 30);
  assert.deepEqual(info.headers, ["시간(분)", "온도(℃)"]);
  const svg = await renderSVG(await compileFigureAsync(doc));
  assert(!/\b(?:Infinity|NaN)\b|<image\b|\$bindState/.test(svg));
});
test("table masks preserve the original cells and track the order of selection even when transposed", () => {
  const {mark} = linkedObject(measurement);
  const stacked = retune(mark, {layout: "top", mask: "C4, B3", style: "step"}).mark;
  const [t, g] = stacked.marks;
  assert(t.type === "table" && g.type === "signalPlot" && g.series[0].kind === "curve");
  assert.deepEqual(t.rows![1].cells[3], {text: "㉡"});
  assert.deepEqual(t.rows![2].cells[4], {text: "㉠"});
  assert.equal(g.series[0].knots.length, 11);
  assert.deepEqual(g.series[0].knots[1], {x: 2, y: 80});
  assert.equal(g.series[0].knots[2].y, 65);
  assert.deepEqual(retune(stacked, {mask: "", style: "line", layout: "side"}).mark, mark);
  assert.throws(() => retune(mark, {mask: "Z12"}), /주소/);
  assert.throws(
    () =>
      retune(mark, {
        data: [
          [1, 2],
          [0, 3],
        ],
      }),
    /증가/,
  );
  assert.throws(() => retune(mark, {high: 30}), /벗어납니다/);
  assert.throws(
    () =>
      retune(mark, {
        data: [
          [0, 4, 5, 6, 7],
          [1, 3, 4, 5, 8],
        ],
      }),
    /측정 자료/,
  );
});
test("moving a linked sample preserves the axis and the legend uses the true series styles", () => {
  const {mark} = linkedObject(measurement, {x: 330, y: 176.5}, blank.page!);
  const modified = retune(mark, {
    data: [
      [0, 8, 2],
      [1, 2, 2],
      [2, 3, 2],
    ],
    style: "dots",
  }).mark;
  const spec = modified.parameters.spec;
  const input = observationInput(spec, spec.elements.panel1)!;
  const edited = retune(modified, input.moved(0, 1, 4)).mark;
  const [t, g] = edited.marks,
    old = modified.marks[1];
  assert(t.type === "table" && g.type === "signalPlot" && old.type === "signalPlot");
  assert.deepEqual(g.yAxis, old.yAxis);
  assert.deepEqual(t.rows![1].cells[1], {text: "4"});
  assert.equal(input.data[0][1], 8);
  assert(g.series.every((q) => q.kind === "curve" && q.markersOnly));
  const k = signalKeys(g)!;
  assert.deepEqual(
    k.entries.map((e) => e.s.name),
    ["A", "B"],
  );
  assert.equal(signalPart(g, "legend")?.kind, "legend");
  const noKey = removeSignalPart(g, "legend");
  assert(!signalKeys(noKey));
  assert.deepEqual(noKey.series, g.series);
});
