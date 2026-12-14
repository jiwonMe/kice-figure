import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {decisionFlow, decisionKey, addDecision, missingChoices} from "../../src/diagrams/decision.js";
import {flowDraft, extendFlow, flowFragment, pasteFlowFragment} from "../../src/diagrams/flow-compose.js";
import {flowFrame, flowLayout} from "../../src/diagrams/flow-geometry.js";
import {fitFlowNode, removeFlowPart} from "../../src/diagrams/flow-edit.js";
import {keyLayout} from "../../src/diagrams/key-geometry.js";
import {labelBox} from "../../src/graphics/diagram-label.js";

test("document outline, off-centre connectors, and text follow the resized paper wave", () => {
  const n = flowDraft("flowDocument", 3, 40, 150, -64, 19, 1).nodes[0];
  assert.equal(n.height, 64);
  const q = flowFrame({...n, waveDepth: 0.25}, {x: 120, y: 100});
  assert.equal(q.port("bottom").y, 116);
  assert.deepEqual(q.port("bottom", q.w / 2), q.paper!.crest);
  assert.equal(q.port("bottom", -q.w / 2).y, 132);
  assert.equal(q.port("right", 1000).y, 116);
  assert.equal(q.labelY, -16);
  for (let i = -10; i <= 10; i++) {
    const p = q.port("bottom", (q.w * i) / 10);
    assert(q.contains(p));
    assert(!q.contains({...p, y: p.y + 0.01}));
  }
  const scaled = fitFlowNode({...n, waveDepth: 0.31, label: {text: "첫째 입장\n둘째 입장"}}, 17);
  const {height} = labelBox(scaled.label!, {x: 0, y: 0}, 17);
  assert(scaled.height * 0.38 >= height);
  const m = flowDraft("flowDecision", 100, 100, 0, 0, 18, 1);
  const next = extendFlow(m, m.nodes[0].id, "bottom", "document");
  assert.equal(next.mark.nodes[1].shape, "document");
  const top = next.mark.nodes[1].y - next.mark.nodes[1].height * 0.5;
  assert(Math.abs(flowLayout(next.mark).edges[0].b.y - top) < 1e-6);
  assert.throws(() => assertFigureSchema({figureVersion: 1, marks: [{...m, nodes: [{...n, waveDepth: 0.401}]}]}));
});

test("a decision creates editable sibling links once and preserves any hand-authored direction", () => {
  const m = flowDraft("flowDecision", 0, 0, 0, 0, 18, 1);
  const first = addDecision(m, 0, "diamond");
  assert.equal(m.nodes.length, 1);
  assert.deepEqual(
    first.nodes.map((n) => n.label?.text),
    ["조건?", "A", "B"],
  );
  assert.deepEqual(
    first.links.map((e) => e.label?.text),
    ["예", "아니요"],
  );
  assert.equal(first.links[0].exit, "bottom");
  assert.equal(first.links[1].entry, "top");
  assert(first.links[1].dash);
  assert.deepEqual(missingChoices(first, 0), []);
  const partial = removeFlowPart(first, "nodes:" + first.nodes[1].id);
  assert.deepEqual(missingChoices(partial, 0), [true]);
  const restored = addDecision(partial, 0, "document");
  assert.deepEqual(restored.links[0], first.links[1]);
  assert.equal(restored.nodes[2].shape, "document");
  assert.equal(restored.links[1].to, restored.nodes[2].id);
  const frag = flowFragment(
    restored,
    restored.nodes.map((n) => n.id),
  );
  const pasted = pasteFlowFragment(m, frag);
  assert.equal(flowLayout(pasted.mark).edges.length, 2);
  assert(pasted.mark.links.every((l) => pasted.roots.includes(l.from) && pasted.roots.includes(l.to)));
});

test("branch generation keeps child coordinates local and clears occupied destinations", () => {
  const m = flowDraft("flowDecision", 0, 0, 0, 0, 15, 1);
  m.nodes.push({id: "parent", x: 320, y: 165, width: 480, height: 300});
  Object.assign(m.nodes[0], {parent: "parent", x: -110, y: -100});
  m.nodes.push({id: "busy", parent: "parent", x: -110, y: -18, width: 125, height: 36});
  const n = addDecision(m, 0, "document");
  const {frames} = flowLayout(n);
  assert.equal(n.nodes[3].parent, "parent");
  assert.equal(frames[3].x, frames[0].x);
  assert.equal(frames[3].y, frames[4].y);
  assert(frames[3].y - frames[3].h > frames[2].y + frames[2].h);
});

test("decision legend keeps its title on the border and fits a wide, editable sample", async () => {
  const m = decisionFlow(205, 170);
  const key = decisionKey(500, 81);
  key.entries.push({id: "range", symbol: "letters", letters: "A∼F", text: "질문"});
  const {box, title, rows, indent} = keyLayout(key);
  assert.equal(title!.y, box.y);
  assert.equal(rows[1].symbolHeight, 15);
  assert(indent > rows.at(-1)!.symbol / 2);
  const spec = {figureVersion: 1 as const, width: 650, height: 345, marks: [m, key]};
  assertFigureSchema(spec);
  const svg = await renderSVG(compileFigure(spec));
  assert(svg.includes("판단 방향") && svg.includes("아니요") && svg.includes("갑의 입장"));
  assert(!svg.includes("NaN"));
});
