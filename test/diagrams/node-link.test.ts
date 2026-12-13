import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View, type SceneGroup, type SceneItem} from "vega";
import {compileFigure} from "../../src/index.js";
import {namedItems, sceneRoot} from "../scene.js";

test("nodeLink joins endpoint IDs after node edits and derives the example from the live first edge", async t => {
  const view = new View(parse(compileFigure({figureVersion: 1, width: 440, height: 210,
    data: [{name: "thinkers", values: [{id: "갑", title: "갑", x: 25, y: 80}, {id: "을", title: "을", x: 125, y: 80}]},
      {name: "criticisms", values: [{source: "갑", target: "을", label: "A"}, {source: "을", target: "갑", label: "B"}]}],
    marks: [{type: "nodeLink", name: "network", nodes: {data: "thinkers", label: "title"}, edges: {data: "criticisms"}, radius: 15,
      laneOffset: 3, head: {length: 10}, criticismKey: {x: 170, y: 10, width: 200, height: 55, exampleY: 80, exampleHeight: 115}}]
  })),{renderer:"none"});
  t.after(() => view.finalize());
  await view.runAsync();
  const network = () => namedItems<SceneGroup>(sceneRoot(view).items[0],"network")[0];
  const heads = () => network().items[1].items as unknown as (SceneItem & {angle:number})[];
  assert.deepEqual(heads().map(p => [p.y,p.angle]), [[77,90],[83,-90]]);
  const clearance = Math.sqrt(17**2 - 3**2);
  assert.ok(Math.abs(heads()[0].x - (125-clearance)) < 1e-8);
  assert.match(await view.toSVG(), /갑이 을에게/);
  await view.change("thinkers", changeset().modify(view.data("thinkers")[0], "title", "나")).runAsync();
  assert.match(await view.toSVG(), /나가 을에게/);
  const row = view.data("thinkers")[1];
  await view.change("thinkers",changeset().modify(row,"x",25).modify(row,"y",180)).runAsync();
  assert.deepEqual(heads().map(p => [p.x,Math.abs(p.angle)]), [[28,180],[22,0]]);
  await view.change("criticisms",changeset().remove(view.data("criticisms")[0])).runAsync();
  assert.match(await view.toSVG(), /을이 나에게/);
  await view.change("thinkers",changeset().remove(row)).runAsync();
  assert.equal(heads().length,0);
});

test("custom node and edge fields react to edits without overwriting the source rows", async t => {
  const view = new View(parse(compileFigure({
    figureVersion: 1, width: 300, height: 100,
    data: [
      {name: "points", values: [
        {name: "A", px: 20, py: 35, cx: "갑"},
        {name: "B", px: 120, py: 35, cx: "을"},
        {name: "C", px: 220, py: 35, cx: "병"}
      ]},
      {name: "connections", values: [{u: "A", v: "B", source: "X"}]}
    ],
    marks: [{
      type: "nodeLink", name: "network", radius: 10,
      nodes: {data: "points", id: "name", x: "px", y: "py", label: "cx"},
      edges: {data: "connections", source: "u", target: "v", label: "source"}
    }]
  })), {renderer: "none"});
  t.after(() => view.finalize());
  const items = (layer: number) =>
    namedItems<SceneGroup>(sceneRoot(view).items[0], "network")[0].items[layer].items as unknown as (SceneItem & {text?: string})[];
  await view.runAsync();
  assert.equal(items(1)[0].x, 108);
  assert.equal(items(2)[0].text, "X");
  assert.equal(items(4)[0].text, "갑");

  const edge = view.data("connections")[0], last = view.data("points")[2];
  await view.change("connections", changeset().modify(edge, "v", "C")).runAsync();
  assert.equal(items(1)[0].x, 208);
  await view.change("connections", changeset().modify(edge, "source", "Y")).runAsync();
  assert.equal(items(2)[0].text, "Y");
  await view.change("points", changeset().modify(last, "px", 260).modify(last, "cx", "정")).runAsync();
  assert.equal(items(1)[0].x, 248);
  assert.equal(items(4)[2].text, "정");

  await view.change("points", changeset().modify(last, "name", "D")).runAsync();
  assert.equal(items(1).length, 0);
  await view.change("connections", changeset().modify(edge, "v", "D")).runAsync();
  assert.equal(items(1)[0].x, 248);
  assert.deepEqual(Object.fromEntries(Object.entries(last)), {name: "D", px: 260, py: 35, cx: "정"});
  assert.deepEqual(Object.fromEntries(Object.entries(edge)), {u: "A", v: "D", source: "Y"});
});
