import assert from "node:assert/strict";
import test from "node:test";
import {parse, View, type SceneGroup, type SceneItem, type SceneText} from "vega";
import {assertFigureSchema, compileFigure, type CladogramMark} from "../../src/index.js";
import {cladeSheet, flipClade, moveCladeLabel, removeLivingPart, splitClade} from "../../src/biology/living-edit.js";
import {cladeLayout} from "../../src/biology/living-geometry.js";
import {sceneRoot} from "../scene.js";

const tree: CladogramMark = {
  type: "cladogram", x: 45, y: 20, width: 180, height: 160, labelGap: 9, stem: 23,
  layout: "horizontal", tree: [["A", "B"], ["C", "D", "E"]]
};

test("horizontal cladogram renders a shared joint for a polytomy and aligned tip labels", async () => {
  const doc = {figureVersion: 1 as const, width: 300, height: 210, marks: [tree]};
  assertFigureSchema(doc);
  const view = new View(parse(compileFigure(doc)), {renderer: "none"});
  try {
    await view.runAsync();
    const scene = (sceneRoot(view).items[0].items[0].items[0] as unknown as SceneGroup).items;
    const labels = scene.find(s => s.marktype === "text")!.items as unknown as SceneText[];
    assert.deepEqual(labels.map(l => [l.text, l.x, l.y, l.align, l.baseline]),
      ["A", "B", "C", "D", "E"].map((text, i) => [text, 234, 20 + i * 40, "left", "middle"]));
    const rules = scene.find(s => s.marktype === "rule")!.items as unknown as (SceneItem & {x2:number;y2:number})[];
    assert.ok(rules.every(s => s.x === s.x2 || s.y === s.y2));
    assert.deepEqual(rules.filter(s => s.x === s.x2).map(s => [s.x, s.y, s.y2]),
      [[135, 20, 60], [135, 100, 180], [45, 40, 140]]);
    const end = rules.at(-1)!;
    assert.deepEqual([end.x, end.y, end.x2, end.y2], [45, 90, 22, 90]);
  } finally {
    view.finalize();
  }
  assert.throws(() => assertFigureSchema({...doc, marks: [{...tree, layout: "invalid"}]}));
  assert.throws(() => assertFigureSchema({...doc, marks: [{...tree, tree: [["A"], "B"]}]}));
});

test("adding, reversing and removing a third child preserves its siblings", () => {
  const extra = splitClade(tree, "1", true);
  assert.deepEqual(extra.tree, [["A","B"], ["C","D","E","F"]]);
  assert.deepEqual(flipClade(extra, "1").tree, [["A","B"], ["F","E","D","C"]]);
  assert.deepEqual(removeLivingPart(extra, "node:13"), tree);
  assert.deepEqual(removeLivingPart(tree, "node:11").tree, [["A","B"], ["C","E"]]);
  assert.deepEqual(moveCladeLabel(tree, 4, 0).tree, [["E","A"], ["B","C","D"]]);
  assert.equal(cladeLayout({...tree, layout:"diagonal"}).branches.length, 7);
});

test("two-digit child indices keep distinct editor paths through sheet and node edits", () => {
  let m = tree;
  for (let i = 0; i < 10; i++) m = splitClade(m, "", true);
  const {sites, tips} = cladeLayout(m);
  assert.equal(new Set(sites.map(s => s.key)).size, sites.length);
  const key = tips.find(t => t.path[0] === 10)!.key;
  assert.notEqual(key, "10");
  assert.equal(tips.find(t => t.key === "10")!.value, "C");
  const [[, next]] = cladeSheet(m, []).write({row: 13, col: 0}, [["new"]]);
  assert.equal((next as string[])[10], "new");
  const reduced = removeLivingPart(m, "node:" + key);
  assert.deepEqual(reduced.tree, m.tree.filter((_, i) => i !== 10));
});
