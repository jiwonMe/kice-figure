import assert from "node:assert/strict";
import test from "node:test";
import {domainGrip} from "../../src/math/function-grips.js";
import {canBoundFill, fillInside} from "../../src/math/fill-controls.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import {parentsOf} from "../../src/math/dependencies.js";

test("selected boundaries ignore internal graphs and axes and keep links to all edges", () => {
  const dsl = `@version: "1.1.0"
@frame: x=-2, y=-2, width=4, height=4
@printWidthMm: 60
@axes: xMin=-1.5, xMax=1.5, yMin=-1.5, yMax=1.5, showLabels=false
A: FreePoint(-1,-1)
B: FreePoint(-1,1)
C: FreePoint(1,1)
D: FreePoint(1,-1)
ab: Segment(A -> B)
bc: Segment(B -> C)
cd: Segment(C -> D)
da: Segment(D -> A)
f: Function("x^2", xMin=-1.2, xMax=1.2)`;
  const edges = ["bc", "da", "ab", "cd"];
  assert(canBoundFill(readSource(dsl), edges));
  const edit = fillInside(dsl, edges, {x: 0.4, y: -0.4});
  const s = readSource(edit.dsl);
  const fill = s.byId.get(edit.ids[0])!;
  assert.deepEqual(parentsOf(s, fill), edges);
  const r = renderMathSync({type: "mathDiagram", dsl: edit.dsl, x: 0, y: 0, width: 600});
  const face = r.scene.items[0];
  assert(face.kind === "path" && face.fill);
  assert.equal(face.d.match(/-?\d+(?:\.\d+)?/g)?.length, 8);
  for (const bad of [[], ["A", "ab"], ["missing"]]) {
    assert.throws(() => fillInside(dsl, bad, {x: 0, y: 0}), /선택/);
  }
});

test("a function extending off the sheet keeps both range controls within reach", () => {
  const paper = {width: 100, height: 80};
  const path = "M-10 90L10 67 50 40 70 10 80-5 100-15";
  assert.deepEqual(domainGrip(path, true, -10, paper), {x: 10, y: 67});
  assert.deepEqual(domainGrip(path, false, 200, paper), {x: 70, y: 10});
  assert.deepEqual(domainGrip("M4 5L6 7", true, 4, paper), {x: 4, y: 5});
  assert.equal(domainGrip("M4 5L6 7", true, -10, paper), undefined);
  assert.equal(domainGrip("M-5 40L-3 50M7 40L8 50", true, -5, paper), undefined);
});
