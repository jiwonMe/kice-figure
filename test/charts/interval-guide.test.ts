import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View, type SceneLine, type SceneRect} from "vega";
import {assertFigureSchema, compileFigure, type FigureSpec, type IntervalMark} from "../../src/index.js";
import {namedItems, sceneRoot} from "../scene.js";

const bars: IntervalMark = {
  type: "interval", name: "bars", from: {data: "obs"},
  band: [{scale: "rows", field: "key"}, {scale: "slots", field: "slot"}],
  extent: {scale: "amount", from: {field: "lo"}, to: {field: "hi"}}
};
const source: FigureSpec = {
  figureVersion: 1, page: {width: 180, height: 120}, plot: {left: 8, top: 6, bottom: {signal: "height-10"}},
  data: [{name: "obs", values: [{key: "B", slot: "x", lo: -1, hi: 3}]}],
  scales: [
    {name: "rows", type: "band", domain: ["A", "B"], range: "plotX"},
    {name: "slots", type: "band", domain: ["x", "y"], range: {band: "rows"}},
    {name: "amount", type: "linear", domain: [-5, 5], range: "plotY"}
  ]
};

test("projection guides follow the side and data-space endpoint of nested intervals", async t => {
  for (const horizontal of [false, true]) {
    for (const opposite of [false, true]) {
      const orient = horizontal ? (opposite ? "top" : "bottom") : (opposite ? "right" : "left");
      const figure: FigureSpec = {...source, scales: source.scales?.map(scale => {
        if (!horizontal) return scale;
        if (scale.name === "rows") return {...scale, range: "plotY" as const};
        if (scale.name === "amount") return {...scale, range: "plotX" as const};
        return scale;
      }), marks: [
        {type: "intervalGuide", name: "guide", target: "bars", at: opposite ? "start" : "end",
          orient: opposite ? orient : undefined, gap: 5, strokeDash: [3, 2], tick: {size: 7}},
        {...bars, orient: horizontal ? "horizontal" : "vertical"}
      ]};
      const view = new View(parse(compileFigure(figure)), {renderer: "none"});
      t.after(() => view.finalize());
      await view.runAsync();
      function verify() {
        const root = sceneRoot(view).items[0];
        const [rule] = namedItems<SceneLine>(root, "guide");
        const [rect] = namedItems<SceneRect>(root, "bars");
        // SVG rect endpoints are normalized, even for negative intervals.
        const value = (view.data("obs")[0] as {hi: number; lo: number})[opposite ? "lo" : "hi"];
        assert.equal(horizontal ? rule.x : rule.y, view.scale("amount")(value));
        if (horizontal) {
          assert.equal(rule.y2, opposite ? rect.y : rect.y + rect.height);
          assert.equal(rule.y, opposite ? 11 : view.height() - 15);
        } else {
          assert.equal(rule.x2, opposite ? rect.x + rect.width : rect.x);
          assert.equal(rule.x, opposite ? view.width() - 5 : 13);
        }
      }
      verify();
      await view.width(220).height(150).change("obs", changeset()
        .modify(() => true, "hi", -3).modify(() => true, "lo", 2).modify(() => true, "slot", "y")).runAsync();
      verify();
    }
  }
});

test("invalid interval-guide settings fail at the authoring field", () => {
  const guide = {type: "intervalGuide", name: "guide", target: "bars"} as const;
  assert.throws(() => assertFigureSchema({...source, marks: [{...guide, tick: {size: -1}}]}), /tick.size/);
  assert.throws(() => compileFigure({...source, marks: [{...guide, target: "absent"}, bars]}), /marks\[0\].target/);
  assert.throws(() => compileFigure({...source, marks: [{...guide, orient: "bottom"}, bars]}), /marks\[0\].orient/);
});
