import assert from "node:assert/strict";
import test from "node:test";
import {compileFigureInput} from "../../src/compile.js";
import {textAlignmentMode} from "../../src/print/text-source.js";
import {makeFlow} from "../../src/diagrams/flow-edit.js";
import {makeStepPlot} from "../../src/charts/signal-steps.js";
import {makePeriod} from "../../src/earth/period-edit.js";
import {at, type Path} from "../../src/workspace/figure-path.js";
import type {Mark} from "vega";

function trace(...marks: unknown[]) {
  const input = {figureVersion: 1, page: {width: 660, height: 353}, marks};
  const before = structuredClone(input);
  const sources = new Map<string, Path>();
  const spec = compileFigureInput(input, new Map(), sources);
  assert.deepEqual(input, before);
  assert.deepEqual(spec, compileFigureInput(input));
  const fragments = (path: Path) =>
    [...sources]
      .filter(([, p]) => JSON.stringify(p) === JSON.stringify(path))
      .map(
        ([k]) =>
          at(
            spec,
            k.split(".").flatMap((j) => ["marks", +j]),
          ) as Mark,
      );
  return {sources, fragments};
}

test("formulae between Korean words stay selectable as one caption, including both sides of a ratio", () => {
  const plot = makeStepPlot(330, 176);
  plot.xAxis.title = {text: "가한 A(*aq*)의 질량(g)", fontSize: 18, mathSize: 22};
  plot.yAxis.title = {text: "\\frac{B(*g*)의 질량(g)}{A(*g*)의 질량(g)}", fontSize: 18, mathSize: 22};
  const {fragments} = trace(plot);
  const x = fragments(["marks", 0, "xAxis", "title", "text"]);
  assert.equal(x.length, 4);
  const y = fragments(["marks", 0, "yAxis", "title", "text"]);
  assert.equal(y.filter((m) => m.type === "path").length, 1);
  assert.equal(y.filter((m) => m.type === "text").length, 6);
});

test("identical node labels, annotations and multiline math map back to distinct authoring fields", () => {
  const m = makeFlow(330, 170);
  m.nodes[2].label = {text: "온도\nA"};
  m.nodes[3].label = {text: "온도\nA"};
  m.annotations = [{text: "온도\nA", x: 33, y: 48, angle: 32, haloWidth: 3}];
  m.nodes[0].label = {text: "\\frac{*v*_1}{*v*_2}"};
  const {fragments} = trace({type: "group", marks: [m]});
  const root = ["marks", 0, "marks", 0];
  for (const i of [2, 3]) assert.equal(fragments([...root, "nodes", i, "label", "text"]).length, 2);
  assert.equal(fragments([...root, "annotations", 0, "text"]).length, 4);
  const math = fragments([...root, "nodes", 0, "label", "text"]);
  assert.equal(math.filter((m) => m.type === "text").length, 2);
  assert.equal(math.filter((m) => m.type === "path").length, 1);
  assert.equal(fragments([...root, "links", 1, "label", "text"]).length, 1);
});

test("derived vertical labels and data-axis labels keep the source text without changing the print spec", () => {
  const m = makePeriod(330, 176);
  m.rows[0].periods[0].upright = true;
  const s = makeStepPlot(330, 176);
  const {fragments} = trace(m, s);
  assert.equal(fragments(["marks", 0, "rows", 0, "periods", 0, "label", "text"]).length, 3);
  assert.equal(fragments(["marks", 1, "series", 0, "intervals", 1, "tick", "text"]).length, 1);
  assert.equal(fragments(["marks", 1, "xAxis", "title", "text"]).length, 1);
});

test("set titles and regions share a Vega layer while retaining independent targets for identical text", () => {
  const m = {
    type: "setDiagram",
    sets: [
      {name: "A", x: 40, y: 50, rx: 33, ry: 35},
      {name: "B", x: 82, y: 50, rx: 35, ry: 35},
    ],
    regions: [{members: ["A", "B"], label: "A"}],
    titles: {},
  };
  const {sources} = trace(m);
  const paths = [...sources.values()].map((p) => p.join("."));
  assert(paths.includes("marks.0.sets.0.name"));
  assert(paths.includes("marks.0.sets.1.name"));
  assert(paths.includes("marks.0.regions.0.label"));
});

test("alignment affects individual lines without displacing their shared attachment or text source", () => {
  const m = makeFlow(280, 137);
  m.annotations = [{text: "구간\n속력 비교", x: 19, y: 45, align: "left"}];
  for (const align of ["left", "center", "right"] as const) {
    m.nodes[0].label = {text: "높이\n처음 높이", align};
    const {sources, fragments} = trace(m);
    const lines = fragments(["marks", 0, "nodes", 0, "label", "text"]);
    assert.equal(lines.length, 2);
    const x = lines.map((line) => Number(at(line, ["encode", "update", "x", "value"])));
    assert.equal(Math.sign(x[0] - x[1]), align === "center" ? 0 : align === "left" ? -1 : 1);
    const all = Array.from(sources.values());
    assert.equal(textAlignmentMode(all.find((p) => p.includes("nodes") && p.at(-3) === 0)!), "block");
    assert.equal(textAlignmentMode(all.find((p) => p.includes("annotations"))!), "anchor");
  }
});

test("a vertical body and a matching suffix have separate source ranges even on a shared text layer", () => {
  for (const font of [undefined, "kice:math"]) {
    const m = {
      type: "verticalText",
      text: "A A",
      x: 20,
      y: 18,
      fill: "#535566",
      suffix: {text: "A", ...(font ? {font} : {})},
    };
    const {sources} = trace(m);
    const positions = [...sources.values()].map((p) => p.slice(2).join("."));
    assert.deepEqual(positions, ["text", "text", "suffix.text"]);
  }
});
