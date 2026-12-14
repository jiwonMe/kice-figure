import test from "node:test";
import assert from "node:assert/strict";
import {makeIsoline} from "../../src/earth/isoline/presets.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {levelPaths} from "../../src/earth/isoline/march.js";
import {readGrid, applyGrid} from "../../src/earth/isoline/grid.js";
import {duplicateContours} from "../../src/earth/isoline/edit.js";
import {fieldLayout} from "../../src/earth/isoline/layout.js";
import {parseResult, applyResult} from "../../src/assistant/patch.js";
import {relatedPresets} from "../../src/assistant/native.js";
import type {IsolineMapMark as Field} from "../../src/earth/isoline/types.js";

const make = () => makeIsoline(330, 176, 1, "emptyField");
const blank = {figureVersion: 1 as const, page: {width: 660, height: 353}, marks: []};
const ramp = {
  values: [
    [0, 5, 10],
    [0, 5, 10],
    [0, 5, 10],
  ],
  step: 2,
};
test("rectangular paste accepts Korean minus signs, CSV, TSV and spaces without losing empty corners", () => {
  for (const s of ["−2\t.4\r\n1\t3\r\n", '\uFEFF"-2",0.4\n1,3', "  -2   4e-1\n 1 3 "]) {
    assert.deepEqual(readGrid(s), [
      [-2, 0.4],
      [1, 3],
    ]);
  }
  for (const s of ["\t2\n3\t4", "x,1\n4,1", "0xa,3\n4,5"]) assert.throws(() => readGrid(s), /A1/);
  assert.throws(() => readGrid("1\t2\n3\t\n"), /B2/);
  assert.throws(() => readGrid("1 2\n3 4 5"), /2행/);
  for (const data of [
    {values: [[1]], step: 2},
    {values: [[1, 2], [3]], step: 1},
    {
      values: [
        [0, 0],
        [0, 0],
      ],
      step: 1,
    },
    {
      values: [
        [0, NaN],
        [1, 2],
      ],
      step: 1,
    },
    {...ramp, step: 0},
    {...ramp, step: 0.0002},
    {...ramp, step: 10},
    {...ramp, start: 10},
    {...ramp, majorEvery: 1.1},
    {...ramp, values: Array(257).fill(Array(256).fill(0))},
  ])
    assert.throws(() => applyGrid(make(), data));
});
test("an exact sample is visited once, open contours end on observations, extrema leave no frame or isolated point", () => {
  const [q] = levelPaths(ramp.values, 5, 100, 60);
  assert.equal(q.closed, false);
  assert.deepEqual(q.points, [
    {x: 50, y: 0},
    {x: 50, y: 30},
    {x: 50, y: 60},
  ]);
  assert.deepEqual(
    levelPaths(
      [
        [1, 1, 1],
        [1, 3, 1],
        [1, 1, 1],
      ],
      3,
      100,
      60,
    ),
    [],
  );
  assert.deepEqual(
    levelPaths(
      [
        [1, 1, 1],
        [1, 3, 1],
        [1, 3, 1],
        [1, 3, 1],
        [1, 1, 1],
      ],
      3,
      100,
      60,
    ),
    [],
  );
  const diagonal = levelPaths(
    [
      [0, 1, 2],
      [1, 2, 3],
      [2, 3, 4],
    ],
    2,
    80,
    60,
  );
  assert.equal(diagonal.length, 1);
  assert.deepEqual(diagonal[0].points, [
    {x: 80, y: 0},
    {x: 40, y: 30},
    {x: 0, y: 60},
  ]);
});
test("alternating cells use the bilinear saddle at the chosen level", () => {
  // Mean > 0 but the bilinear saddle is negative. The top edge must
  // connect to the left, not to the right.
  const paths = levelPaths(
    [
      [10, -4],
      [-4, 1],
    ],
    0,
    14,
    14,
  );
  assert.equal(paths.length, 2);
  assert.deepEqual(paths[0].points, [
    {x: 10, y: 0},
    {x: 0, y: 10},
  ]);
  assert.deepEqual(
    paths,
    levelPaths(
      [
        [-10, 4],
        [4, -1],
      ],
      0,
      14,
      14,
    ),
  );
  const [high] = levelPaths(
    [
      [10, -4],
      [-4, 2],
    ],
    0,
    14,
    14,
  );
  assert.equal(high.points[1].x, 14);
});
test("depression hachures depend on the inward gradient, not the direction of the path", async () => {
  const hill = [
    [0, 0, 0],
    [0, 30, 0],
    [0, 0, 0],
  ];
  for (const direction of [-1, 1]) {
    const values = hill.map((r) => r.map((v) => direction * v));
    const {next, curves} = applyGrid(make(), {
      values,
      step: 10,
      majorEvery: 2,
      hollows: true,
      smooth: true,
      labels: "major",
    });
    assert.equal(curves.length, 2);
    assert.ok(curves.every((q) => q.closed && !!q.hachures === direction < 0));
    const large = curves.find((q) => q.strokeWidth)!;
    assert.equal(large.value, direction === 1 ? "20" : "−20");
    assert.deepEqual(curves.find((q) => !q.strokeWidth)?.labels, []);
    const spec = assertFigureSchema({...blank, marks: [next]});
    assert.doesNotMatch(await renderSVG(compileFigure(spec)), /NaN|undefined/);
  }
});
test("ticks shorten on a small closed depression", () => {
  const {curves} = applyGrid(make(), {
    values: [
      [40, 40, 40],
      [40, 0, 40],
      [40, 40, 40],
    ],
    start: 2,
    step: 12,
    hollows: true,
  });
  const a = curves[0].hachures!;
  assert.ok(a.length < 4);
  assert.ok(a.length < curves[1].hachures!.length);
  assert.ok(a.spacing < curves[1].hachures!.spacing);
});
test("major labels use the level index even for negative decimals; a sheet never mutates input", () => {
  const values = [
      [-0.4, 0.4],
      [-0.4, 0.4],
    ],
    data = {values, step: 0.1, start: -0.3, majorEvery: 3, labels: "major" as const, unit: "℃"};
  const {curves, next} = applyGrid(make(), data);
  assert.deepEqual(
    curves.map((q) => q.value),
    ["−0.3℃", "−0.2℃", "−0.1℃", "0℃", "0.1℃", "0.2℃", "0.3℃"],
  );
  assert.equal(curves.filter((q) => q.strokeWidth && q.labels?.length).length, 3);
  assert.ok(curves.every((q) => !q.smooth));
  values[0][0] = 100;
  assert.equal(next.grid?.values[0][0], -0.4);
  const dense = applyGrid(make(), {...ramp, step: 0.2}).curves;
  assert.ok(dense.every((q) => !q.labels?.length));
});
test("revising a grid keeps drawings and duplicates; equal levels reattach, missing levels leave sites in place", () => {
  const before = make();
  before.lines.push({
    id: "G1",
    knots: [
      {x: 20, y: 10},
      {x: 100, y: 10},
    ],
    value: "미지",
  });
  const a = applyGrid(before, ramp);
  const b = duplicateContours(a.next, [1]).next;
  assert.equal(b.lines.at(-1)!.gridLevel, undefined);
  b.stations = [
    {id: "A", position: {line: b.lines[1].id, at: 0.5}},
    {id: "B", position: {line: b.lines[2].id, at: 0.3}},
    {id: "C", position: {line: "G1", at: 0.4}},
  ];
  const old = structuredClone(b);
  const change = {
    values: [
      [0, 4, 8],
      [0, 4, 8],
    ],
    step: 4,
  };
  const {next, kept} = applyGrid(b, change);
  assert.equal(kept, 2);
  assert.equal(next.lines.length, 3);
  const {sites} = fieldLayout(next);
  assert.deepEqual(sites[0].s.position, {x: fieldLayout(b).sites[0].x, y: b.height / 2});
  assert.ok(Math.abs(sites[1].x - b.width / 2) < 1e-6);
  assert.ok("line" in sites[1].s.position && sites[1].s.position.line === next.lines[2].id);
  assert.deepEqual(sites[2].s.position, b.stations[2].position);
  assert.deepEqual(b, old);
  const add = applyGrid(b, change, "add");
  assert.equal(add.kept, b.lines.length);
  assert.equal(add.next.lines.filter((q) => q.gridLevel != null).length, 1);
  const replace = applyGrid(b, change, "replace");
  assert.equal(replace.next.lines.length, 1);
  assert.deepEqual(replace.next.stations?.[2].position, {x: 52, y: 10});
});
test("AI sends a compact grid, generated contours validate and cell patches regenerate just once", () => {
  assert.equal(relatedPresets("관측표로 등온선을 그려 줘")[0], "emptyField");
  const proposal = applyResult(
    blank,
    parseResult(JSON.stringify({preset: "emptyField", set: {grid: ramp}})),
    {},
    new Map(),
    make,
  );
  const m = proposal.doc.marks![0] as Field;
  assert.equal(m.lines.length, 4);
  const patch = [
    {op: "replace", path: "/marks/0/grid/step", value: 12},
    {op: "replace", path: "/marks/0/grid/values/0/2", value: 20},
  ];
  const after = applyResult(proposal.doc, parseResult(JSON.stringify({patch})), {selected: ["0"]}).doc;
  const updated = after.marks![0] as Field;
  assert.deepEqual(
    updated.lines.map((q) => q.gridLevel),
    [12],
  );
  assert.equal(updated.lines[0].knots[0].y, 0);
  assert.equal(m.grid?.step, 2);
  assert.throws(() => applyResult(proposal.doc, parseResult(JSON.stringify({patch})), {selected: ["1"]}), /선택/);
});
