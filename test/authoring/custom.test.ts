import {test} from "node:test";
import assert from "node:assert/strict";
import {compose} from "../../src/authoring/compose.js";
import {catalog} from "../../src/authoring/catalog.js";
import {exampleCall} from "../../src/authoring/model.js";
import {customTool, proofTool} from "../../src/authoring/custom/compile.js";
import {dial, markets, ramp, starterTools} from "../../src/authoring/custom/examples.js";
import {deriveSpec, handlesForPlan} from "../../src/authoring/custom/derive.js";
import {bind} from "../../src/authoring/custom/binding.js";
import {calculate} from "../../src/authoring/custom/calculation.js";
import type {ToolSpec, Node} from "../../src/authoring/custom/spec.js";
import {compileFigureAsync, renderSVG} from "../../src/index.js";

const make = (spec: ToolSpec, args = {}) => {
  const t = customTool(spec);
  return compose({panels: [{tool: t.id, args}]}, new Map([[t.id, t]])).doc.marks!;
};
const stage = (elements: Record<string, Node>): ToolSpec => ({
  title: "자작",
  subject: "science",
  version: 1,
  root: "main",
  state: {},
  elements: {
    main: {type: "Figure", children: ["paper"]},
    paper: {type: "Stage", children: Object.keys(elements)},
    ...elements,
  },
});
test("user tool files are independent documents that render into native, portable elements", async () => {
  for (const s of starterTools) {
    const t = customTool(JSON.parse(JSON.stringify(s)));
    const doc = proofTool(t);
    const svg = await renderSVG(await compileFigureAsync(doc));
    assert(!/<image |\b(?:NaN|Infinity)\b/.test(svg));
    assert(!JSON.stringify(doc).includes("$state"));
    assert.deepEqual(proofTool(customTool(t.spec)), doc);
  }
  const a = make(dial, {n: 12, first: 4, target: 4});
  assert(a[0].type === "radialDiagram" && a[1].type === "drawingGuide");
  assert.equal(a[0].bands[0].slices.length, 12);
  assert.equal(a[0].bands[0].slices.at(-1)!.label!.text, "15");
  assert(Math.abs(a[1].guides![0].to.x - 87) < 0.001);
  assert.equal(make(dial, {show: false}).length, 2);
  assert(!customTool(dial).visible({show: false}).has("target"));
  assert.equal(dial.state.n, 8);
  const [m, , n] = make(markets, {amount: 4});
  assert(m.type === "signalPlot" && n.type === "signalPlot");
  assert.equal(m.yAxis.unit, n.yAxis.unit);
  assert.equal(m.xAxis.unit, n.xAxis.unit);
  const [u, , v] = make(ramp, {t: 6});
  assert(
    u.type === "signalPlot" && v.type === "signalPlot" && u.series[0].kind === "curve" && v.series[0].kind === "curve",
  );
  assert.equal(u.series[0].knots[1].x, 6);
  assert.equal(v.series[0].knots[1].x, 2);
});

test("each built-in tool can be turned into a reusable form without changing its geometry", () => {
  for (const tool of catalog) {
    const plan = {columns: 1, panels: [exampleCall(tool)]};
    const spec = deriveSpec(plan);
    assert.deepEqual(make(spec), compose(plan).doc.marks, tool.id);
  }
  const call = exampleCall(catalog.find((t) => t.id === "thinLens")!);
  const plan = {columns: 2, panels: [call, {...call, args: {...call.args, view: "setup"}}]};
  const handles = handlesForPlan(plan);
  const second = handles.find((q) => q.key === "p2_focal")!;
  second.mode = "linked";
  second.link = "p1_focal";
  const spec = deriveSpec(plan, handles);
  const [a, b] = make(spec, {p1_focal: 12});
  assert(a.type === "opticalBench" && b.type === "opticalBench");
  assert.equal(a.construction!.focalLength, b.construction!.focalLength);
  assert(!Object.keys(spec.state).includes("p2_focal"));
});

test("repeat binds item fields, arithmetic and index; new layers extend existing native drawing tools", async () => {
  const spec = stage({
    axis: {type: "Dimension", props: {from: [45, 70], to: [225, 70], baseline: 98, label: "*L*"}},
    patch: {
      type: "Polygon",
      props: {
        points: [
          [40, 140],
          [120, 140],
          [80, 195],
        ],
        fill: "#eee",
        pattern: "hatch",
      },
    },
    note: {
      type: "Text",
      props: {x: {$calc: "45+i*90"}, y: 50, text: {$template: "{i+1} {item}"}},
      repeat: {statePath: "/tags"},
    },
    part: {type: "Circle", props: {x: {$calc: "45+i*90"}, y: 70, r: 4, fill: "#111"}, repeat: 3},
    box: {type: "Rect", props: {x: 240, y: 40, width: 80, height: 45}},
    angle: {type: "Angle", props: {vertex: [300, 180], from: [380, 180], to: [335, 145], label: "α", rays: true}},
    spring: {type: "Spring", props: {from: [180, 165], to: [230, 165], coils: 4, radius: 5}},
  });
  spec.elements.main.children!.unshift("tags");
  spec.elements.tags = {type: "Names", props: {label: "점 이름"}};
  spec.state.tags = ["P", "Q", "R"];
  const t = customTool(spec);
  const doc = proofTool(t);
  assert.match(JSON.stringify(doc.marks), /3 R/);
  assert.equal(doc.marks!.length, 11);
  assert(!/NaN|Infinity/.test(await renderSVG(await compileFigureAsync(doc))));
});

test("a binding can only address the freshly constructed preset", () => {
  const raw = {type: "pendulum", x: 30, y: 10, length: 133, radius: 8, positions: [{id: "a", angle: 30}]};
  const spec = stage({p: {type: "Preset", props: {preset: "pendulum", bindings: {"/positions/0/angle": 40}}}});
  const r = proofTool(customTool(spec, "user:draft", () => raw));
  const m = r.marks![0];
  assert(m.type === "pendulum");
  assert.equal(m.positions[0].angle, 40);
  assert.equal(raw.positions[0].angle, 30);
  for (const path of ["/positions/8/angle", "/positions/0/__proto__", "/positions/length", "/type", "/constructor"]) {
    spec.elements.p.props!.bindings = {[path]: 12};
    assert.throws(() => proofTool(customTool(spec, "user:draft", () => raw)));
  }
});

test("tool expressions are bounded numbers, not arbitrary JavaScript", () => {
  const scope = {
    state: {
      n: 2,
      rows: [
        [4, 5],
        [3, 9],
      ],
    },
    item: [10, 7],
    i: 1,
  };
  assert.equal(calculate("2+3*4^2", scope), 50);
  assert.equal(calculate("-2^2", scope), -4);
  assert.equal(calculate("rows[i][1]+item[0]", scope), 19);
  assert.equal(calculate("sind(90)*len(rows)", scope), 2);
  assert.deepEqual(bind({$map: {statePath: "/rows"}, value: {$item: "1"}}, scope), [5, 9]);
  assert.equal(bind({$if: {$state: "/n", eq: 2}, then: 1, else: {$calc: "0/0"}}, scope), 1);
  for (const input of [
    "2%0",
    "rows[3]",
    "location.href",
    "window()",
    "a=1",
    "({})",
    "sin(0,1)",
    "2 3",
    "sqrt(-1)",
    "1/0",
    "2^9999",
    "Date.now()",
    "__proto__",
    "0()",
  ])
    assert.throws(() => calculate(input, scope));
  for (const v of [
    {$state: "/__proto__"},
    {$state: "/rows/length"},
    {$eval: "1+1"},
    {$map: 80, value: {$map: 80, value: {$map: 80, value: 1}}},
  ]) {
    assert.throws(() => bind(v, scope));
  }
});

test("references, inputs and work amplification are validated before accepting a tool", () => {
  const change = (fn: (s: ToolSpec) => void) => {
    const spec = structuredClone(dial);
    fn(spec);
    assert.throws(() => make(spec));
  };
  change((s) => s.elements.wheel.children!.push("wheel"));
  change((s) => s.elements.wheel.children!.push("bad"));
  change((s) => (s.elements.disk.type = "script"));
  change((s) => (s.state.n = 0));
  change((s) => (s.elements.count.props!.value = {$bindState: "/constructor"}));
  change((s) => (s.elements.slot.props!.label = "javascript:1"));
  change((s) => (s.elements.paper.repeat = 7));
  change((s) => (s.elements.needle.props!.stroke = "url(#other)"));
  change((s) => (s.elements.dummy = {type: "Text"}));
  change((s) => (s.elements.disk.repeat = 81));
  change((s) => (s.elements.hub.props!.r = {$state: "/missing"}));
  assert.throws(() => make(stage({q: {type: "Text", props: {html: "<script/>"}}})));
  assert.throws(() => compose({panels: [{tool: "user:draft", args: {}}]}));
});
