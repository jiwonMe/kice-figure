import test from "node:test";
import assert from "node:assert/strict";
import {makeGridMap} from "../../src/maps/grid/presets.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {operationGuide} from "../../src/assistant/guide.js";
import type {GridMapMark} from "../../src/maps/grid/types.js";
const plan = (path: string, value?: unknown, op = "replace") => ({op, path, value});
const mark = makeGridMap(240, 170, 1, true);
const doc = {figureVersion: 1 as const, marks: [mark]};
const reply = (...patch: unknown[]) => parseResult(JSON.stringify({patch}));
test("AI edits fill omitted cell paths locally without changing the address of a neighbour", () => {
  const base = "/marks/0/panels/0/";
  const proposal = applyResult(
    doc,
    reply(
      plan(base + "values/3/4", "E"),
      plan(base + "values/3/3", 0, "add"),
      plan(base + "fills/3/3", "gray"),
      plan(base + "values/3/3", undefined, "remove"),
    ),
  );
  const panel = (proposal.doc.marks![0] as GridMapMark).panels[0];
  assert.deepEqual(panel.values, [[], [], [], ["", "", "", "", "E"]]);
  assert.deepEqual(panel.fills, [[], [], [], ["", "", "", "gray"]]);
  assert.deepEqual(mark.panels, [{}]);
  const guide = operationGuide({
    doc,
    task: "선택 칸만 회색으로",
    scope: {selected: ["0"]},
    presets: [],
    create: () => undefined,
  });
  assert.match(guide, /fills\/2\/0/);
});
test("empty cells obey selected layers and assignment bounds", () => {
  for (const key of ["values/5/0", "values/0/5", "fills/0/0", "values/0/9999999", "values/-1/0", "values/x/1"]) {
    assert.throws(() => applyResult(doc, reply(plan("/marks/0/panels/0/" + key, "bogus"))));
  }
  assert.throws(() => applyResult(doc, reply(plan("/marks/0/panels/0/values/2/0", "x")), {selected: ["1"]}), /선택/);
});
