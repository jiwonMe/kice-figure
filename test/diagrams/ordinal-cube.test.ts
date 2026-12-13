import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View, type SceneItem, type SceneText} from "vega";
import {compileFigure, type FigureSpec} from "../../src/index.js";
import {namedItems, sceneItems, sceneRoot} from "../scene.js";

test("ordinalCube projects the named fields and moves labels with edited vertices", async t => {
  const figure: FigureSpec = {
    figureVersion: 1, width: 250, height: 240,
    data: [{name: "choices", values: [{X: 0, Y: 1, Z: 1, id: "㉠"}]}],
    marks: [{type: "ordinalCube", name: "vertices", from: {data: "choices"},
      x: 80, y: 150, size: 60, depthX: 30, depthY: 20,
      xField: "X", yField: "Y", zField: "Z", labelField: "id"}]
  };
  const view = new View(parse(compileFigure(figure)), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  const group = sceneRoot(view).items[0];
  const point = () => namedItems<SceneItem>(group, "vertices")[0];
  const choice = () => group.items.flatMap(m => m.marktype === "text" ? sceneItems<SceneText>(m) : [])
    .find(item => item.text === "㉠")!;
  assert.deepEqual([point().x, point().y, choice().x, choice().y], [50, 70, 50, 70]);
  const [row] = view.data("choices");
  await view.change("choices", changeset().modify(row, "X", 1).modify(row, "Z", 0)).runAsync();
  assert.deepEqual([point().x, point().y, choice().x, choice().y], [110, 130, 110, 130]);
});

test("cube legend keeps complete criteria when one line must shrink", async t => {
  const long = "사회 제도가 서로의 의견을 합리적으로 조정하는 정도";
  const spec = compileFigure({figureVersion: 1, width: 310, height: 160,
    data: [{name: "points", values: []}], marks: [{type: "ordinalCube", x: 52, y: 100, size: 40,
      from: {data: "points"}, xField: "x", yField: "y", zField: "z", labelField: "name",
      legend: {x: 120, y: 20, width: 170, fontSize: 16, criteria: {x: long, y: "평화 실현", z: "사회의 변화"}}
    }]});
  const view = new View(parse(spec), {renderer: "none"});
  t.after(() => view.finalize());
  await view.runAsync();
  const svg = await view.toSVG();
  assert.ok(svg.includes(long));
  assert.doesNotMatch(svg, /…/u);
  const visible = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].filter(m => !m[1].includes('opacity="0"'));
  const words = long.split(" ");
  const drawn = visible.filter(m => words.includes(m[2]));
  assert.equal(drawn.map(m => m[2]).join(" "), long);
  for (const word of drawn) {
    const size = Number(word[1].match(/font-size="([\d.]+)/)?.[1]);
    assert.ok(size > 0 && size < 16);
  }
});
