import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {koreaPaths, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {worldPaths, type WorldMapMark} from "../../src/maps/world-map.js";
import {rowsOf} from "../../src/maps/map-edit.js";
import {sheetDefaults, editSheetField, reorderRegions, sheetSymbols, pasteSheet} from "../../src/maps/sheets/data.js";
import {mapSheet} from "../../src/maps/sheets/layout.js";
import {fieldTripSheet} from "../../src/maps/sheets/preset.js";
import type {FigureGroupMark} from "../../src/types.js";
const box = {x: 12, y: 18, width: 628, height: 300};
const m: KoreaMapMark = {
  type: "koreaMap",
  x: 0,
  y: 0,
  width: 315,
  height: 204,
  level: "province",
  provinces: ["51", "43", "47"],
  regions: [
    {id: "43", value: 0},
    {id: "47", value: 220},
  ],
  classes: {breaks: [20], colors: ["#ddd", "#aaa"]},
};
const ids = ["51", "47", "43"],
  names = ["강원", "경북", "충북"];
const render = (g: FigureGroupMark) =>
  renderSVG(
    compileFigure(
      assertFigureSchema({figureVersion: 1, typography: "kice-print", page: {width: 660, height: 353}, marks: [g]}),
    ),
  );
test("regional data follows identity through paste, reordering and renumbering without exposing teacher notes", async () => {
  const original = structuredClone(m);
  const draft = sheetDefaults(m, ids, "compare");
  assert.equal(draft.fields[0].cells["43"], "0");
  assert.equal(draft.fields[0].cells["51"], "");
  assert.equal(draft.shade, false);
  const q = pasteSheet(draft, "지역\t면적\t인구\n경북\t4\t5\n강원\t9\t7\n충북\t0\t6", names, sheetSymbols(m, draft));
  const order = reorderRegions(q, 2, 0);
  assert.deepEqual(q.ids, ids);
  const result = mapSheet(m, {...order, symbol: "korean"}, box, koreaPaths(m));
  assert.deepEqual(result.table.rows![1].cells, ["(가)", "0", "6"]);
  assert.equal(rowsOf(result.map).find((r) => r.id === "43")?.label, "(가)");
  assert.deepEqual(m, original);
  assert.deepEqual(result.map.classes, m.classes);
  const svg = await render(result.group);
  assert.doesNotMatch(svg, /NaN|Infinity|강원|충북|경북/);
  assert.match(svg, /지역 \(가\)/);
  assert.match(svg, /SGIS/);
});
test("ambiguous paste never replaces the current region data", () => {
  const draft = sheetDefaults(m, ids, "matrix");
  const load = (text: string) => pasteSheet(draft, text, names, ["A", "B", "C"]);
  assert.throws(() => load("지역\t점수\nC\t2\nA\t4"), /3개/);
  assert.throws(() => load("지역\t값\nA\t1\nB\t2\nB\t3"), /두 번/);
  assert.throws(() => load("지역\t값\nA\t1\nB\t2\nF\t3"), /첫 열/);
  const next = load("지역\t공항\nB\to\nA\t\nC\tX");
  assert.deepEqual(mapSheet(m, next, box).table.rows![1].cells, ["공항", "", "○", "×"]);
  assert.deepEqual(mapSheet(m, draft, box).table.rows![1].cells, ["고속 철도역", "", "", ""]);
});
test("a world worksheet fits each orientation, preserves country values and keeps the existing codes", async () => {
  const world: WorldMapMark = {
    type: "worldMap",
    ...box,
    scale: 1.34,
    centralMeridian: 150,
    equator: 142,
    countries: [
      {id: "032", fill: "#bbb", label: "X"},
      {id: "478", label: "Y"},
    ],
  };
  const draft = sheetDefaults(world, ["478", "032"], "trip", false);
  assert.equal(draft.symbol, "existing");
  const q = editSheetField(draft, 0, "바닷가 모래 언덕과 바람의 방향을 관찰한다.", "478");
  const paths = worldPaths(world);
  for (const side of ["bottom", "left", "right"] as const) {
    const r = mapSheet(world, {...q, side, paper: true}, box, paths);
    assert.equal(r.map.type, "worldMap");
    if (r.map.type === "worldMap") assert.equal(r.map.centralMeridian, world.centralMeridian);
    assert.deepEqual(r.symbols, ["Y", "X"]);
    const {x, y, width, height} = r.tableBox;
    assert.ok(r.table.x >= x && r.table.y >= y - 1e-4);
    assert.ok(r.table.y + r.table.rows!.reduce((s, row) => s + row.height!, 0) <= y + height + 1e-4);
    assert.ok(r.table.columns!.reduce((s, c) => s + c.width!, 0) <= width + 1e-4);
    assert.deepEqual(r.table.rows![1].cells[0], "1일 차");
    const svg = await render(r.group);
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
});
test("the field-trip insertion starts with four editable layers and is discoverable from a Korean prompt", async () => {
  assert.ok(relatedPresets("충청도 현장 답사 계획서를 만들자").includes("fieldTripSheet"));
  const group = fieldTripSheet(330, 176);
  assert.deepEqual(
    group.marks!.map((m) => m.type),
    ["examPaper", "examCard", "koreaMap", "table"],
  );
  assert.match(await render(group), /답사/);
});
