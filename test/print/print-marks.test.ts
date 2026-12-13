import assert from "node:assert/strict";
import test from "node:test";
import {changeset, parse, View} from "vega";
import {sceneRoot, namedItems as named, sceneItems} from "../scene.js";
import type {TestContext} from "node:test";
import type {SceneGroup, SceneItem, SceneRect, SceneLine} from "vega";
import {compileFigure, type FigureSpec, type FigureGroupMark} from "../../src/index.js";

async function runFigure(t: TestContext, figure: Omit<FigureSpec, "figureVersion" | "page">) {
  const view = new View(parse(compileFigure({figureVersion: 1, width: 100, height: 80, ...figure})), {renderer: "none"});
  t.after(() => view.finalize());
  return view.runAsync();
}

test("hatch follows the live bounds of filtered reversed bars inside a nested scope", async t => {
  const group: FigureGroupMark = {
    name: "panel", type: "group",
    marks: [
      {
        name: "hatchStrokes", type: "interval", orient: "horizontal", from: {data: "rows"},
        band: [{scale: "bands", field: "key"}], extent: {scale: "left", from: {value: 0}, to: {field: "value"}}
      },
      {
        name: "hatching", type: "hatch", targets: ["hatchStrokes"], where: {field: "key", equal: "B"},
        spacing: 6, phase: -1
      }
    ]
  };
  const view = await runFigure(t, {
    signals: [{name: "leftOrigin", value: 90}],
    data: [{name: "rows", values: [{key: "A", value: 5}, {key: "B", value: 4}]}],
    scales: [
      {name: "left", type: "linear", domain: [0, 10], range: [{signal: "leftOrigin"}, 0]},
      {name: "bands", type: "band", domain: ["A", "B"], range: [5, 35]}
    ],
    marks: [group]
  });
  const [panel] = named<SceneGroup>(sceneRoot(view).items[0], "panel");
  const lines = () => sceneItems<SceneLine>(named<SceneGroup>(panel, "hatching")[0].items[0]);
  function insideBar() {
    const bar = named<SceneRect & {datum: {key: string}}>(panel, "hatchStrokes").find(item => item.datum.key === "B");
    assert.ok(bar);
    assert.ok(!Object.hasOwn(bar, "offsets"));
    for (const line of lines()) {
      for (const [x, y] of [[line.x, line.y], [line.x2, line.y2]]) {
        assert.ok(x >= bar.x && x <= bar.x + bar.width && y >= bar.y && y <= bar.y + bar.height);
      }
      assert.ok(Math.abs((line.x2 - line.x) + (line.y2 - line.y)) < 1e-8);
    }
  }
  insideBar();
  const initial = lines().length;
  assert.ok(initial > 0);
  await view.change("rows", changeset().modify((row: {key: string}) => row.key === "B", "value", 9)).runAsync();
  assert.ok(lines().length > initial);
  insideBar();
  const beforeResize = lines().length;
  await view.signal("leftOrigin", 40).runAsync();
  assert.ok(lines().length < beforeResize);
  insideBar();
  await view.change("rows", changeset().modify((row: {key: string}) => row.key === "B", "value", 0)).runAsync();
  assert.equal(lines().length, 0);
});

test("hatch lines clip to the target at the specified rising angle", async t => {
  const angle = 50.5;
  const view = await runFigure(t, {marks: [
    {type: "rect", name: "area", encode: {update: {
      x: {value: 10}, y: {value: 20}, width: {value: 30}, height: {value: 10}
    }}},
    {type: "hatch", name: "stripes", targets: ["area"], angle, spacing: 5}
  ]});
  const [hatch] = named<SceneGroup>(sceneRoot(view).items[0], "stripes");
  const lines = sceneItems<SceneLine>(hatch.items[0]);
  assert.ok(lines.length > 1);
  const slope = Math.tan(angle * Math.PI / 180);
  for (const {x, y, x2, y2} of lines) {
    assert.ok(x >= 10 && x2 <= 40 && y2 >= 20 && y <= 30);
    assert.ok(Math.abs((x2 - x) * slope - (y - y2)) < 1e-8);
  }
  for (const invalid of [-91, 91]) {
    assert.throws(() => compileFigure({figureVersion: 1, marks: [
      {type: "hatch", targets: ["area"], angle: invalid}
    ]}), /\.angle/);
  }
});

test("hatch phase follows target data edits independently of rectangle geometry", async t => {
  const view = await runFigure(t, {
    data: [{name: "rows", values: [{x: 12, pattern: {phase: 1}}, {x: 42}]}],
    marks: [
      {type: "rect", name: "boxes", from: {data: "rows"}, encode: {update: {
        x: {field: "x"}, y: {value: 4}, width: {value: 18}, height: {value: 10}
      }}},
      {type: "hatch", name: "stripes", targets: ["boxes"], spacing: 6, phase: {field: "pattern.phase"}}
    ]
  });
  const pattern = named<SceneGroup>(sceneRoot(view).items[0], "stripes")[0];
  function check(phase: number) {
    const lines = sceneItems<SceneLine>(pattern.items[0]);
    assert.ok(lines.some(line => line.x < 40) && lines.some(line => line.x > 40));
    for (const line of lines) {
      const expected = line.x < 40 ? phase : 0;
      const pitch = (line.x + line.y - 14 - expected) / 6;
      assert.ok(Math.abs(pitch - Math.round(pitch)) < 1e-8);
    }
  }
  check(1);
  await view.change("rows", changeset().modify((row: {x: number}) => row.x === 12, "pattern", {phase: -2})).runAsync();
  check(-2);
  await view.change("rows", changeset().modify(() => true, "pattern", null)).runAsync();
  check(0);
});

test("a wave resolves its per-datum endpoints, orientation and paper through Vega", async t => {
  const view = await runFigure(t, {
    background: "#fefefe",
    data: [{name: "sections", values: [{center: 2, start: 6, end: 18}]}],
    scales: [{name: "scale", type: "linear", domain: [0, 10], range: [0, 100]}],
    marks: [{
      name: "cuts", type: "axisBreak", from: {data: "sections"}, orient: "vertical",
      start: {field: "start"}, end: {field: "end"}, at: {scale: "scale", field: "center"},
      amplitude: 2, gap: 3, strokeWidth: 1
    }]
  });
  const [cut] = named<SceneGroup>(sceneRoot(view).items[0], "cuts");
  function geometry() {
    const [outline, gap] = cut.items.map(mark => sceneItems<SceneLine>(mark));
    assert.equal(outline[0].strokeWidth, 5);
    assert.equal(gap[0].strokeWidth, 3);
    assert.equal(gap[0].stroke, "#fefefe");
    assert.equal(Math.min(...outline.map(point => point.x)), -2);
    assert.equal(Math.max(...outline.map(point => point.x)), 2);
    return [cut.x, cut.y + outline[0].y, cut.y + outline[outline.length - 1].y];
  }
  assert.deepEqual(geometry(), [20, 6, 18]);
  await view.change("sections", changeset().modify(() => true, "end", 34)).runAsync();
  assert.deepEqual(geometry(), [20, 6, 34]);
});

test("hatch reports unresolved source marks with their authoring path", () => {
  assert.throws(() => compileFigure({figureVersion: 1, marks: [{type: "hatch", targets: ["missing"]}]}),
    /marks\[0\].targets.*missing/);
});

test("an arrowhead rotates about its tip and follows its source point", async t => {
  const view = await runFigure(t, {
    data: [{name: "periods", values: [{end: 3, bearing: 120}]}],
    scales: [{name: "time", type: "linear", domain: [0, 10], range: [0, 100]}],
    marks: [
      {name: "periodEnds", type: "arrowhead", from: {data: "periods"}, direction: "right",
        x: {scale: "time", field: "end"}, y: 25, length: 8, width: 6, fill: "#444"},
      {name: "axisEnd", type: "arrowhead", shape: "curved", x: 10, y: 4},
      {name: "spoke", type: "arrowhead", from: {data: "periods"}, x: 52, y: 48, direction: {field: "bearing"}}
    ]
  });
  const root = sceneRoot(view).items[0];
  const [arrow] = named<SceneItem & {fill: string}>(root, "periodEnds");
  assert.deepEqual([arrow.x, arrow.y, arrow.fill], [30, 25, "#444"]);
  assert.equal(arrow.bounds.x2, arrow.x);
  assert.equal(arrow.bounds.x1, arrow.x - 8);
  const [axis] = named<SceneItem & {path: string}>(root, "axisEnd");
  assert.equal(axis.bounds.y1, 4);
  assert.match(axis.path, /Q/);
  const [spoke] = named<SceneItem & {angle: number}>(root, "spoke");
  assert.deepEqual([spoke.angle, spoke.x, spoke.y], [120, 52, 48]);
  assert.deepEqual([spoke.bounds.x2, spoke.bounds.y2], [52, 48]);
  await view.change("periods", changeset().modify(() => true, "end", 7).modify(() => true, "bearing", 240)).runAsync();
  assert.equal(spoke.angle, 240);
  assert.deepEqual([spoke.bounds.x1, spoke.bounds.y2], [52, 48]);
  assert.equal(arrow.x, 70);
  assert.equal(arrow.bounds.x2, 70);
});

test("stipple clips a shared staggered lattice to filtered, resizing rectangles", async t => {
  const view = await runFigure(t, {
    data: [{name: "boxes", values: [
      {x: 3, y: 3, w: 8, patterned: true}, {x: 30, y: 3, w: 5, patterned: false}
    ]}],
    marks: [
      {name: "rectangles", type: "rect", from: {data: "boxes"}, encode: {update: {
        x: {field: "x"}, y: {field: "y"}, width: {field: "w"}, height: {value: 8}
      }}},
      {name: "dots", type: "stipple", targets: ["rectangles"], where: {field: "patterned", equal: true},
        radius: 1.5, spacing: {x: 6, y: 4}, phase: {x: 1, y: 2}, origin: "group", stagger: true}
    ]
  });
  const pattern = named<SceneGroup>(sceneRoot(view).items[0], "dots")[0];
  function positions() {
    assert.equal(pattern.items[0].items.length, 1);
    const group = pattern.items[0].items[0];
    return sceneItems<SceneItem>(group.items[0]).map(dot => [group.x + dot.x, group.y + dot.y]);
  }
  assert.deepEqual(positions(), [[7, 2], [4, 6], [10, 6], [7, 10]]);
  // The top row intersects the rectangle even though the disk centres lie above it.
  assert.match(await view.toSVG(), /<clipPath[^>]*><rect[^>]*width="8" height="8"/);
  await view.change("boxes", changeset().modify((row: {patterned: boolean}) => row.patterned, "w", 17)).runAsync();
  assert.ok(positions().some(([x, y]) => x === 19 && y === 2));
  assert.match(await view.toSVG(), /<clipPath[^>]*><rect[^>]*width="17" height="8"/);
  await view.change("boxes", changeset().modify(() => true, "patterned", false)).runAsync();
  assert.equal(pattern.items[0].items.length, 0);
  assert.throws(() => compileFigure({figureVersion: 1, marks: [{type: "stipple", targets: ["unknown"]}]}),
    /targets.*unknown/);
});

test("horizontal, vertical and descending hatches stay on their group lattice inside live rectangles", async t => {
  const view = await runFigure(t, {
    data: [{name: "boxes", values: [{x: 3, y: 5}, {x: 13, y: 11}]}],
    marks: [
      {type: "rect", name: "areas", from: {data:"boxes"}, encode: {update: {
        x:{field:"x"}, y:{field:"y"}, width:{value:16}, height:{value:12}
      }}},
      ...([0, 90, -45] as const).map((angle, index) => ({
        type:"hatch" as const, name:"pattern"+index, targets:["areas"], origin:"group" as const, angle, spacing:5, phase:2
      }))
    ]
  });
  function check() {
    for (const [index, angle] of [0,90,-45].entries()) {
      const group = named<SceneGroup>(sceneRoot(view).items[0],"pattern"+index)[0];
      const lines = sceneItems<SceneLine>(group.items[0]);
      assert.ok(lines.length > 2);
      for (const line of lines) {
        if (angle === 0) assert.equal(line.x2-line.x,16);
        if (angle === 90) assert.equal(line.y2-line.y,12);
        if (angle === -45) assert.ok(Math.abs((line.x2-line.x)-(line.y2-line.y))<1e-8);
        const lattice = ((angle === 0 ? line.y : angle === 90 ? line.x : line.x-line.y)-2)/5;
        assert.ok(Math.abs(lattice-Math.round(lattice))<1e-8);
      }
    }
  }
  check();
  await view.change("boxes",changeset().modify(view.data("boxes")[0],"y",9)).runAsync();
  check();
});
