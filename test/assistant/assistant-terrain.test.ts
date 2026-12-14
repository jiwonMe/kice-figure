import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describe} from "../../src/assistant/engine.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {availableTerrain, terrainFactory} from "../../src/assistant/terrain.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {figureTerms} from "../../src/assistant/references.js";
import {terrainSources} from "../../src/earth/isoline/terrain.js";
import {makeIsoline} from "../../src/earth/isoline/presets.js";
import {developSurveys} from "../../src/earth/isoline/open.js";
import {assertFigureSchema} from "../../src/index.js";
import type {FigureSpec} from "../../src/types.js";
import type {IsolineMapMark as Field} from "../../src/earth/isoline/types.js";

const blank: FigureSpec = {figureVersion: 1, marks: [], page: {width: 660, height: 353}};
const empty = (key: string, at?: {x: number; y: number}) =>
  key === "emptyField" ? makeIsoline(at?.x ?? 330, at?.y ?? 176, 1, "emptyField") : undefined;
const load = (key: string) =>
  assertFigureSchema(
    JSON.parse(
      readFileSync(
        new URL(
          "../examples/reference/" + key + ".figure.json",
          import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
        ),
        "utf8",
      ),
    ),
  );

test("all seven named backgrounds come from retrieved surveys, never from the generated answer", () => {
  const hidden = terrainFactory(empty, new Map());
  for (const ref of terrainSources) {
    assert.equal(hidden(ref.key), undefined);
    const sample = load(ref.file);
    const bases = new Map([[ref.file, sample]]);
    const create = terrainFactory(empty, bases);
    const task = ref.label + " 지형도에 타원 표시";
    const options = availableTerrain(task, bases);
    assert.equal(options[0].key, ref.key);
    const presets = options.map((q) => q.key);
    const hints = operationGuide({doc: blank, task, presets, scope: {}, create, bases});
    const eg = hints
      .split("\n")
      .find((s) => s.startsWith(ref.key + " → "))!
      .split(" → ")[1];
    const {doc} = applyResult(blank, parseResult(eg), {}, bases, create);
    const m = doc.marks![0] as Field;
    const source = sample.marks![ref.index] as Field;
    assert.deepEqual(m.grid!.values, source.grid!.values);
    assert.match(m.grid!.geo!.credit!, /Copernicus/);
    assert(m.lines.length > 0 && !m.grid!.generate);
    assert(!m.areas && !m.stations && !m.annotations);
    assert.match(figureTerms([source]), /실제 지형도/);
    assert(hints.length < 8100);
  }
});

test("huge surveys reserve room for a selected feature on the second panel and exact grid cell edits", () => {
  const id = "2023-JUN-hangukji-Q10-F01";
  const raw = load(id);
  const bases = new Map([[id, raw]]);
  const create = terrainFactory(empty, bases);
  const doc = developSurveys(raw);
  const left = doc.marks![0] as Field,
    right = doc.marks![1] as Field;
  const text = describe(doc);
  assert(text.length < 6200);
  assert.match(text, /146 rows x 185 columns/);
  assert.match(text, /매봉산/);
  assert(!text.includes(JSON.stringify(left.grid!.values[0].slice(0, 7)).slice(1, -1)));
  const scope = {selected: ["1"]};
  assert.doesNotMatch(describe(doc, scope), /해안분지/);
  const options = {doc, presets: [], scope, create, focus: '{"path":"/marks/1/areas/0"}'};
  const area = operationGuide({...options, task: "선택한 C 구역을 왼쪽으로 옮겨 줘"});
  assert.match(area, /\/marks\/1\/areas\/0\/x = /);
  assert(!area.includes("/marks/0/"));
  const i = right.lines.findIndex((q) => q.knots.length > 6);
  const selected = "/marks/1/lines/" + i + "/knots/5";
  const node = operationGuide({
    ...options,
    task: "선택한 점을 오른쪽으로 이동",
    focus: JSON.stringify({path: selected}),
  });
  assert(node.includes(selected + "/x = " + right.lines[i].knots[5].x));
  const task = "관측표의 DT89 셀 표고를 451로 바꿔 줘";
  const guide = operationGuide({...options, task, scope: {selected: ["0"]}, focus: undefined});
  const pointer = "/marks/0/grid/values/88/123";
  assert(guide.includes(pointer + " = " + left.grid!.values[88][123]));
  const message = JSON.stringify({patch: [{op: "replace", path: pointer, value: 451}]});
  const result = applyResult(doc, parseResult(message), {selected: ["0"]});
  assert.equal((result.doc.marks![0] as Field).grid!.values[88][123], 451);
  assert.deepEqual(result.doc.marks![1], right);
  assert.notEqual(left.grid!.values[88][123], 451);
  const fromBase = applyResult(blank, parseResult(JSON.stringify({base: id, patch: []})), {}, bases, create);
  assert.deepEqual(fromBase.doc, doc);
});
