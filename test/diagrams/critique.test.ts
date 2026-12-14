import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {connectPairs, critiqueFlow, critiqueKey, missingPairs} from "../../src/diagrams/critique.js";
import {flowLayout} from "../../src/diagrams/flow-geometry.js";
import {reverseFlowLink} from "../../src/diagrams/flow-edit.js";
import {distance} from "../../src/graphics/routed-path.js";
import {keyLayout} from "../../src/diagrams/key-geometry.js";

test("each criticism stays beside its own arrow through rotations, offsets, spacing and reversal", () => {
  const m = critiqueFlow(170, 135);
  const edge = m.links![0];
  edge.pairOffset = 8;
  edge.separation = 19;
  edge.labelGap = 13.8;
  for (const angle of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2, 4.984]) {
    m.nodes[1].x = m.nodes[0].x + 205 * Math.cos(angle);
    m.nodes[1].y = m.nodes[0].y + 205 * Math.sin(angle);
    const e = flowLayout(m).edges[0];
    const q = flowLayout({...m, links: [reverseFlowLink(edge, 0)]}).edges[0];
    assert(Math.abs(distance(e.mid, q.mid)) < 1e-6);
    for (const key of ["label", "caption"] as const) {
      const pos = e.captionPosition(key, 20).origin;
      const article = e.pair!.arrows[key === "label" ? 1 : 0];
      const other = e.pair!.arrows[key === "label" ? 0 : 1];
      assert(Math.abs(distance(pos, article.mid) - 13.8) < 1e-6);
      assert(distance(pos, other.mid) > 32);
      assert(distance(pos, q.captionPosition(key, 20).origin) < 1e-6);
    }
  }
});
test("connecting two or three selected people fills only missing pairs and uses unused letters", () => {
  const m = critiqueFlow(180, 172);
  const ids = m.nodes.map((n) => n.id);
  assert.deepEqual(missingPairs(m, ids), []);
  assert.equal(connectPairs(m, ids), m);
  const initial = {...m, links: m.links!.slice(0, 1)};
  const p = connectPairs(initial, ids);
  assert.equal(initial.links.length, 1);
  assert.deepEqual(p.links, m.links);
  assert.equal(connectPairs(initial, ["N3", "N3"]), initial);
  assert.equal(connectPairs(initial, ["N3", "unknown"]), initial);
  const side = connectPairs({...m, links: []}, ["N2", "N3"]);
  assert(side.links![0].swap);
  assert(side.links![0].pairLabels);
  const q = flowLayout(side).edges[0];
  assert(q.captionPosition("label", 20).origin.y < q.mid.y);
  side.nodes[2].x = side.nodes[1].x + side.nodes[1].width + 12;
  assert(flowLayout(side).edges[0].length > 5);
});
test("a two-way diagram and letter key compile without a separate layer per arrow", async () => {
  const flow = critiqueFlow(190, 155);
  const key = critiqueKey(490, 125);
  const spec = {figureVersion: 1 as const, width: 620, height: 340, marks: [flow, key]};
  assertFigureSchema(spec);
  assert(keyLayout(key).rows[1].symbol > 36);
  const svg = await renderSVG(compileFigure(spec));
  assert(svg.includes("비판의 방향") && svg.includes("비판의 내용"));
  assert(!svg.includes("NaN"));
});
