import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {
  assertFigureSchema,
  compileFigure,
  renderSVG,
  type FlowDiagramMark,
  type FlowLink,
  type FlowNode,
} from "../../src/index.js";
import {flowLayout, flowFrame, flowRoute} from "../../src/diagrams/flow-geometry.js";
import {labelBox} from "../../src/graphics/diagram-label.js";
import {
  forkFlowNode,
  makeDivision,
  addFlowNode,
  arrangeFlowRing,
  attachToRing,
  flowTarget,
  flowSheets,
  makeFlow,
  makeFlowCycle,
  releaseRing,
  reconnectFlow,
  removeFlowPart,
  reparentFlow,
  reverseFlowLink,
} from "../../src/diagrams/flow-edit.js";
import {arcRoute, distance, projectRoute} from "../../src/graphics/routed-path.js";
const near = (a: number, b: number, epsilon = 1e-5) => assert.ok(Math.abs(a - b) < epsilon, a + " ≠ " + b);
const node: FlowNode = {id: "a", x: 0, y: 0, width: 100, height: 50};
const link: FlowLink = {id: "e", from: "a", to: "b"};
const b = flowFrame({...node, id: "b", x: 180, y: 50});

test("automatic ports intersect diamonds, ellipses, and rounded corners at the actual outline", () => {
  for (const shape of ["box", "ellipse", "diamond", "pill"] as const) {
    const a = flowFrame({...node, shape, corner: 12});
    const r = flowRoute(link, a, b, 12);
    near(r.a.x, (b.x * r.a.y) / b.y);
    near(r.a.x, a.port("right", r.a.y).x);
    near(r.b.x, 130);
    const edge = a.port("top", 49);
    assert.ok(a.contains(edge));
    assert.ok(!a.contains({...edge, y: edge.y - 0.02}));
    near(r.front!.tip.x, r.b.x);
  }
  const q = flowRoute({...link, exit: "right", entry: "left", exitOffset: 4, entryOffset: 6}, flowFrame(node), b, 12);
  assert.deepEqual(q.a, {x: 50, y: 4});
  assert.deepEqual(q.b, {x: 130, y: 56});
});

test("labels on the first leg follow the moving elbow, and branches project back onto the visible line", () => {
  const m = makeFlow(260, 175);
  const e = m.links![1];
  e.branches = [{at: 0.78, dx: 23, dy: 33, bend: 6}];
  const before = flowLayout(m).edges[1];
  near(before.anchor(e.label!).y, before.a.y);
  m.nodes[2].x -= 88;
  m.nodes[2].y += 30;
  const q = flowLayout(m).edges[1];
  near(q.anchor(e.label!).x, before.anchor(e.label!).x - 44);
  near(projectRoute(q, q.branches[0].path.a), 0.78);
  assert.equal(q.joints.length, 1);
  const reverse = reverseFlowLink(e, q.bend);
  const r = flowRoute(reverse, q.to, q.from, 10);
  near(distance(q.anchor(e.label!), r.anchor(reverse.label!)), 0);
  near(distance(q.at(0.78), r.at(reverse.branches![0].at)), 0);
});

test("containers preserve local geometry, reject loops, and release marks without orphaned connectors", () => {
  const m = makeFlow(230, 210);
  const child = reparentFlow(m, 1, "N1"),
    group = reparentFlow(child, 2, "N2");
  assert.equal(reparentFlow(group, 0, "N3"), group);
  const p = flowLayout(group).frames[2];
  group.nodes[0].x += 17;
  near(flowLayout(group).frames[2].x, p.x + 17);
  group.links![2].branches = [{at: 0.5, target: "N1"}];
  const next = removeFlowPart(group, "nodes:N1");
  near(flowLayout(next).frames[1].x, p.x + 17);
  assert.equal(next.nodes[0].parent, undefined);
  assert.deepEqual(next.links!.at(-1)!.branches, []);
  assert.equal(next.links!.length, 2);
  assert.throws(
    () => flowLayout({...group, nodes: group.nodes.map((q) => (q.id === "N1" ? {...q, parent: "N3"} : q))}),
    /cycle/,
  );
  assert.throws(() => flowLayout({...group, links: [{...link, from: "missing"}]}), /unknown/);
  assert.throws(() => flowLayout({...group, links: [group.links![1], group.links![1]]}), /unique/);
});
test("a circular layout shares a true radius and releases attached links as editable arcs", () => {
  const m = makeFlowCycle(210, 190);
  m.ring!.rotation = 73;
  m.ring!.radius = 118;
  const layout = flowLayout(m);
  for (const q of layout.edges) {
    for (const v of [0, 0.13, 0.5, 0.96, 1]) near(distance(q.at(v), m.ring!), 118);
    const r = flowRoute(reverseFlowLink(q.edge, q.bend), q.to, q.from, 12);
    near(distance(q.at(0.64), r.at(0.36)), 0);
  }
  const next = releaseRing(m);
  assert.equal(next.ring, undefined);
  for (const [i, q] of flowLayout(next).edges.entries()) near(distance(q.mid, layout.edges[i].mid), 0);
  const arranged = arrangeFlowRing(next);
  assert.ok(arranged.ring);
  const free = releaseRing(arranged, 0);
  assert.equal(free.nodes[0].angle, undefined);
  assert.ok(attachToRing(free, 0).nodes[0].angle !== undefined);
  assert.equal(reconnectFlow(free, 1, "to", "X").links![1].route, "straight");
  const p = arcRoute({x: 0, y: 0}, {x: 26, y: 0}, -39);
  near(p.point(p.length / 2).y, -39);
});

test("parallel arrows and their identifiers preserve the direction on the printed cycle", () => {
  const read = (id: string): FlowDiagramMark =>
    JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8")).marks[0];
  const q = flowLayout(read("2026-CSAT-biology2-Q17-F01"));
  const [outer, inner] = q.edges.slice(-2);
  assert.equal(outer.edge.label!.text, "ㄴ");
  assert.equal(inner.edge.label!.text, "ㄱ");
  assert.ok(outer.mid.y > inner.mid.y && outer.a.x > outer.b.x && inner.a.x < inner.b.x);
  const v = read("2024-SEP-biology2-Q10-F01");
  assert.equal(v.nodes.find((n) => n.id === "Y2")?.caption?.text, "ㄷ");
  assert.equal(v.nodes.find((n) => n.id === "오른쪽")?.label?.text, "ㄴ");
});

test("connections choose a target in screen space and can be edited in bulk", () => {
  const m = makeFlow(0, 0),
    {frames} = flowLayout(m),
    p = frames[0].port("top");
  assert.equal(flowTarget(frames, {x: p.x, y: p.y - 5}, "N3", 2)?.side, "top");
  assert.equal(flowTarget(frames, {x: p.x, y: p.y - 5}, "N3", 3), undefined);
  assert.equal(flowTarget(frames, p, "N1", 1), undefined);
  const updated = addFlowNode(m, "ellipse", 1);
  assert.equal(updated.next.links!.at(-1)!.to, updated.next.nodes.at(-1)!.id);
  const {nodes, links} = flowSheets(m, ["marks", 0]);
  assert.throws(() => nodes.write({row: 0, col: 1}, [["a", "3.2", "5", "0"]]), /E1/);
  assert.throws(() => links.write({row: 1, col: 2}, [["N2"]]), /distinct/);
  const [[, next]] = links.write({row: 0, col: 1}, [["N2", "N1"]]);
  assert.equal((next as FlowLink[])[0].to, "N1");
  assert.equal(m.links![0].to, "N2");
});

test("overlap, short arrows and curved routes never leak invalid numbers into the SVG", async () => {
  const m = makeFlow(213, 152);
  for (const route of ["straight", "pair", "xFirst", "yFirst", "viaX", "viaY", "arc", "wave"] as const) {
    const e = m.links![0];
    Object.assign(e, {route, bend: 34, arrow: "both", cycles: 3, branches: [{at: 0.18, target: "N4", bend: -25}]});
    assertFigureSchema({figureVersion: 1, marks: [m]});
    const svg = await renderSVG(compileFigure({figureVersion: 1, width: 460, height: 360, marks: [m]}));
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|connection-trace|data-gizmo/);
  }
  const overlap = flowRoute(link, b, b, 16);
  assert.equal(overlap.d, "");
});

test("paired arrows keep their gap and swap both heads even after rotation", () => {
  const e: FlowLink = {
    ...link,
    route: "pair",
    frame: {margin: 4, padding: 7},
    separation: 13,
    label: {text: "A", leader: true, dy: -25},
  };
  const a = flowFrame(node);
  const q = flowRoute(e, a, b, 12),
    r = flowRoute(reverseFlowLink(e, q.bend), b, a, 12);
  const pair = q.pair!;
  near(distance(pair.arrows[0].a, pair.arrows[1].b), 13);
  near(distance(q.mid, q.anchor(e.label!)), 13.5);
  near(distance(r.anchor(e.label!), q.anchor(e.label!)), 0);
  for (const [i, {a, b}] of pair.arrows.entries()) {
    near(distance(r.pair!.arrows[1 - i].b, a), 0);
    near(distance(r.pair!.arrows[1 - i].a, b), 0);
  }
});
test("new division children follow their parent and cell tails stay local", () => {
  const m = makeDivision(202, 160);
  const next = forkFlowNode(m, 4);
  assert.equal(next.nodes.length, 9);
  assert.equal(next.links?.length, 8);
  const child = next.nodes[7];
  child.shape = "sperm";
  child.tail = {x: -20, y: 18};
  const before = flowLayout(next).frames[7];
  next.nodes[0].x += 17;
  const moved = flowLayout(next).frames[7];
  near(moved.cell!.tip.x, before.x - 3);
  near(moved.cell!.tip.y, before.y + 18);
  assert.equal(m.nodes.length, 7);
});
test("compact vertical word gaps are included in the draggable label extent", () => {
  const label = {text: "생\n물\n\n요\n인", leading: 20, emptyLineHeight: 9};
  const compact = labelBox(label, node, 19),
    regular = labelBox({...label, emptyLineHeight: undefined}, node, 19);
  near(regular.height - compact.height, 11);
  near(regular.width, compact.width);
});

test("rounded four-leg connectors keep both ports and both elbows on reversal", () => {
  const a = flowFrame({id: "A", x: 20, y: 208, width: 24, height: 30, shape: "ellipse"});
  const b = flowFrame({id: "B", x: 157, y: 28, width: 28, height: 32, shape: "diamond"});
  const e: FlowLink = {
    id: "L",
    from: "A",
    to: "B",
    exit: "right",
    entry: "bottom",
    route: "stepX",
    bend: 26,
    secondBend: -29,
    endGap: 3,
    rounding: 13,
    arrow: "none",
    label: {text: "L", at: 0.2},
  };
  const g = flowRoute(e, a, b, 11),
    r = reverseFlowLink(e, g.bend),
    h = flowRoute(r, b, a, 11);
  assert.match(g.d, /A13,13/);
  assert.equal(g.joints.length, 3);
  assert.ok(g.elbow && h.elbow);
  assert.deepEqual(r.route, "stepY");
  for (let i = 0; i <= 50; i++) assert.ok(distance(g.at(i / 50), h.at(1 - i / 50)) < 1e-7);
  assert.ok(distance(g.anchor(e.label!), h.anchor(r.label!)) < 1e-7);
  assert.deepEqual(reverseFlowLink(r, h.bend).secondBend, e.secondBend);
});
