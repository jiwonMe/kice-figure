import assert from "node:assert/strict";
import test from "node:test";
import {coordinates} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {renderMathSync} from "../../src/math/render.js";

test("decimal roots on a sampling boundary retain their branch on a line, a circle and a second function", () => {
  // At 0.6, (-4 + 459 * .01) + .01 < .6 < -4 + 460 * .01.
  // Lost roots used to make Intersect(..., index=1) jump to index 0.
  for (const r of [0.31, 0.45, 0.57, 0.6, 0.84, 0.9, 0.94, 1, 1.02, 1.11, 1.4]) {
    const dsl = `@version: "1.1.0"
@printWidthMm: 60
@frame: x=-4, y=-2, width=8, height=6
f: Function("abs(x)-${r}", xMin=-3, xMax=3)
g: Function("abs(x)-${r}", xMin=-4, xMax=4)
h: Function("0", xMin=-4, xMax=4)
O: FreePoint(0, 0)
c: Circle(center=O, radius=${r})
A: Intersect(Axis(x), f, index=0)
B: Intersect(Axis(x), f, index=1)
C: Intersect(g, h, index=0)
D: Intersect(g, h, index=1)
E: Intersect(h, c, index=0)
F: Intersect(h, c, index=1)`;
    const mark = {type: "mathDiagram" as const, x: 0, y: 0, width: 709, dsl};
    const out = renderMathSync(mark, true);
    const {frame, points} = inspectMath(mark, out);
    const {world} = coordinates(frame!, out.scene);
    for (const id of "ABCDEF") {
      const p = world(points[id]);
      const x = "ACE".includes(id) ? -r : r;
      assert(
        Math.abs(p.x - x) < 0.00001 && Math.abs(p.y) < 0.00001,
        id + " expected " + x + ", got " + JSON.stringify(p),
      );
    }
  }
});
