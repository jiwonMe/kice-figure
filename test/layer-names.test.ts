import test from "node:test";
import assert from "node:assert/strict";
import {compileFigureInput, type MarkSources} from "../src/compile.js";
import {makeMapLegend} from "../src/maps/map-key.js";
import {renderSVG} from "../src/index.js";
test("repeated layer captions remain editable but cannot conflict with another compiled dataset", async () => {
  const labels = [makeMapLegend(95, 50), makeMapLegend(225, 50)];
  const spec = {
    figureVersion: 1,
    page: {width: 320, height: 180},
    marks: [
      ...labels,
      {type: "text", name: "제목", encode: {update: {text: {value: "제목"}}}},
      {type: "group", name: "__kice_layer_0", marks: [makeMapLegend(90, 135), makeMapLegend(225, 135)]},
    ],
    data: [{name: "제목", values: []}],
  };
  const source = structuredClone(spec);
  const sources: MarkSources = new Map();
  const v = compileFigureInput(spec, sources);
  assert.deepEqual(source, spec);
  assert.deepEqual(sources.get("marks"), [0, 1, 2, 3]);
  assert.deepEqual(sources.get("marks[3].marks"), [0, 1]);
  const names = v.marks!.map((m) => m.name);
  assert.equal(new Set(names).size, 4);
  assert.equal(names[0], "지도 범례");
  assert.equal(names[3], "__kice_layer_0");
  assert.notEqual(names[2], "제목");
  const group = v.marks![3];
  assert.ok(group.type === "group");
  assert.equal(group.marks![0].name, names[0]);
  assert.notEqual(group.marks![1].name, names[0]);
  const svg = await renderSVG(v);
  assert.equal(svg.split("상위 지역").length - 1 >= 4, true);
});
