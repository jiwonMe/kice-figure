import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {pointIntent} from "../../src/math/motion/intent.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {readSource} from "../../src/math/source.js";
import {coordinates, length} from "../../src/math/coordinates.js";
import {inspectMath} from "../../src/math/inspect.js";
import {traceLocus} from "../../src/math/motion/locus.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";

test("a selected intersection shows the actual curve retained by its current driver", () => {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 700, dsl: mathPresets.mathArea.dsl};
  const print = renderMathSync(m, true);
  const ins = inspectMath(m, print);
  const c = coordinates(ins.frame!, print.scene);
  for (const [drive, f] of [
    ["변수 slope", (x: number) => -x * x + 4 * x],
    ["변수 rootX", (x: number) => 0.5 * x],
  ] as const) {
    for (const zoom of [0.65, 1.8]) {
      const motion = studyPoint(m, "Q", ins.frame!, {drive, zoom})!;
      const branches = motion.drives.find((d) => d.name === drive)!.locus!.arms;
      assert.equal(branches.length, 2);
      assert(motion.drives.filter((d) => d.name !== drive).every((d) => !d.locus));
      for (const arm of branches) {
        assert(length(arm.points[0], ins.points.Q) < 0.001);
        assert(length(arm.points.at(-1)!, ins.points.Q) * zoom > 25);
        for (const [i, p] of arm.points.entries()) {
          const {x, y} = c.world(p);
          assert(Math.abs(y - f(x)) < 0.001);
          if (i) assert(length(p, arm.points[i - 1]) * zoom <= 20.01);
        }
      }
    }
  }
  assert(studyPoint(m, "Q", ins.frame!, {zoom: 1})?.drives.every((d) => !d.locus));
  assert(studyPoint(m, "Q", ins.frame!)?.drives.every((d) => !d.locus));
});

test("an endpoint has one reachable direction and gaps stay open even with invalid probes", () => {
  const input = {owner: "P", field: "t", value: 0, lo: 0, hi: 1};
  let calls = 0;
  const result = traceLocus(input, 1, (v) => {
    assert(v >= 0 && v <= 1);
    calls++;
    return {x: v * 44, y: 0};
  })!;
  assert(calls < 45);
  assert.equal(result.arms.length, 1);
  assert.equal(result.arms[0].end, "limit");
  assert.equal(result.arms[0].points.at(-1)!.x, 44);
  const gap = traceLocus({...input, value: 0.5}, 1, (v) =>
    v < 0.25 ? undefined : {x: v * 100, y: v > 0.75 ? 500 : 0},
  )!;
  for (const arm of gap.arms) {
    assert.equal(arm.end, "unknown");
    assert(arm.points.every((p) => p.x >= 25 && p.x <= 75 && p.y === 0));
  }
  assert.equal(
    traceLocus(input, 1, () => ({x: 0, y: 1})),
    undefined,
  );
});

test("a returning projection stops at its turning point", () => {
  const input = {owner: "P", field: "t", value: 0.75, lo: 0, hi: 1};
  const arm = traceLocus(input, 1, (v) => ({x: 0, y: 480 * (v - 0.5) ** 2}))!.arms[0];
  assert.equal(arm.end, "limit");
  assert(arm.points.every((p, i) => !i || p.y < arm.points[i - 1].y));
  assert(arm.points.at(-1)!.y < 0.5);
});
test("clicking a projected turn seeds the selected branch even for large angular changes", () => {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 709, dsl: mathPresets.mathTetrahedron.dsl};
  const print = renderMathSync(m, true);
  const inspection = inspectMath(m, print);
  const id = "R",
    drive = "변수 turn";
  const motion = studyPoint(m, id, inspection.frame!, {drive, zoom: 1})!;
  const locus = motion.drives.find((g) => g.name === drive)!.locus!;
  const p = inspection.points[id];
  assert.equal(locus.arms.length, 2);
  for (const arm of locus.arms) {
    const i = Math.floor(arm.points.length * 0.74),
      a = arm.points[i - 1],
      b = arm.points[i];
    const to = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
    const request = pointIntent(
      readSource(m.dsl),
      new Map([[id, motion]]),
      {...print, inspection, dsl: m.dsl},
      {id, part: "point"},
      [id],
      drive,
      p,
      to,
      false,
      0,
      1,
    );
    assert(typeof request !== "string" && request.seed?.key === "@.turn");
    const result = solveMotion(m, request);
    assert(result.error < 1, "unreached " + JSON.stringify({to, result: result.error}));
    assert.equal(result.dsl.replace(/^@let: turn = .+$/m, ""), m.dsl.replace(/^@let: turn = .+$/m, ""));
  }
});
test("a short screen displacement cannot hop over invalid logarithm inputs on a real exam", () => {
  const {dsl} = JSON.parse(readFileSync("examples/reference/2023-SEP-math_common-Q21-F01.figure.json", "utf8"))
    .marks[0];
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 1018, dsl};
  const drive = "변수 ratioAB";
  const trace = studyPoint(m, "D", readSource(dsl).frame!, {drive, zoom: 0.72})!.drives.find(
    (d) => d.name === drive,
  )!.locus!;
  assert(trace.arms[0].points.length > 2);
  assert(trace.arms.every((a) => a.points.every((p) => p.value > 1)));
});
