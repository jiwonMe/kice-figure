import test from "node:test";
import assert from "node:assert/strict";
import {extendFlow, flowDraft, placeFlowNode, flowFragment, pasteFlowFragment} from "../../src/diagrams/flow-compose.js";
import {makeFlow, makeFlowCycle} from "../../src/diagrams/flow-edit.js";
import {flowLayout} from "../../src/diagrams/flow-geometry.js";
import type {FlowDiagramMark} from "../../src/diagrams/flow-types.js";
import {assertFigureSchema, compileFigure} from "../../src/index.js";

test("blank flow drawing converts either drag direction to a centred, labelled node", () => {
  const m = flowDraft("flowBox", 100, 80, -80, -40, 16, 1);
  assert.deepEqual([m.x, m.y, m.nodes[0].width, m.nodes[0].height], [60, 60, 80, 40]);
  const q = extendFlow(m, "N1", "right", "diamond", {x: 42, y: 2}, true).mark;
  assert(q.nodes[1].x > 40 + q.nodes[1].width / 2);
  assert.equal(q.nodes[1].y, 0);
  assert.equal(q.links?.[0].route, "xFirst");
  const p = extendFlow(q, "N2", "bottom", "pill").mark;
  assert(p.nodes[2].y > 0);
  const item = placeFlowNode(p, m.nodes[0], {x: 80, y: -100});
  assert.equal(item.mark.nodes[3].id, "N4");
  assert.equal(item.mark.links!.length, 2);
  assert.equal(m.nodes.length, 1);
  compileFigure(assertFigureSchema({figureVersion: 1, marks: [item.mark]}));
});
test("flow fragments remap local connectors, omit external branches and keep children in their own frame", () => {
  const m: FlowDiagramMark = {
    ...makeFlow(200, 300),
    name: "flow1",
    nodes: [
      {id: "outer", x: 10, y: 5, width: 130, height: 140},
      {id: "a", parent: "outer", x: 25, y: -24, width: 20, height: 20},
      {id: "b", parent: "outer", x: 25, y: 24, width: 20, height: 20},
      {id: "c", x: 240, y: 0, width: 60, height: 40},
    ],
    links: [
      {
        id: "e",
        from: "a",
        to: "b",
        branches: [
          {at: 0.2, target: "c"},
          {at: 0.7, target: "outer"},
        ],
      },
      {id: "f", from: "b", to: "c"},
    ],
  };
  const clip = flowFragment(m, ["outer"]);
  assert.equal(clip.name, undefined);
  assert.equal(clip.nodes.length, 3);
  assert.equal(clip.links!.length, 1);
  assert.equal(clip.links![0].branches!.length, 1);
  const {mark, roots} = pasteFlowFragment(m, clip);
  assert.equal(roots.length, 1);
  const [p, a, b] = mark.nodes.slice(4);
  assert.equal(a.parent, p.id);
  assert.equal(b.parent, p.id);
  const copied = mark.links!.at(-1)!;
  assert.equal(copied.branches![0].target, p.id);
  assert.equal(copied.from, a.id);
  assert.equal(copied.to, b.id);
  const frames = flowLayout(mark).frames;
  assert.equal(frames[5].x, frames[1].x + 12);
  assert.equal(frames[5].y, frames[1].y + 12);
  const loose = flowFragment(m, ["a"]);
  assert.equal(loose.nodes[0].parent, undefined);
  assert.equal(loose.nodes[0].x, 35);
  assert.equal(loose.nodes[0].y, -19);
  assert.equal(m.links![0].branches!.length, 2);
});
test("pasting a ring subset into another diagram preserves the visible arc without copying the orbit", () => {
  const source = makeFlowCycle(200, 120);
  const clip = flowFragment(
    source,
    source.nodes.map((n) => n.id),
  );
  const dest = makeFlow(320, 220);
  const {mark} = pasteFlowFragment(dest, clip, 0);
  assert.equal(mark.ring, undefined);
  const a = flowLayout(source).frames[0],
    b = flowLayout(mark).frames[dest.nodes.length];
  assert(Math.abs(a.x + source.x - b.x - dest.x) < 0.001);
  assert(Math.abs(a.y + source.y - b.y - dest.y) < 0.001);
  assert(clip.links!.some((l) => l.route === "arc"));
  assert.equal(mark.nodes.length, dest.nodes.length + source.nodes.length);
});
