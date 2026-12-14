import assert from "node:assert/strict";
import test from "node:test";
import {coordinateLinks, linkableAxes, linkCoordinates, releaseCoordinates} from "../../src/math/coordinate-links.js";
import {removeRows} from "../../src/math/edit.js";
import {inspectMath} from "../../src/math/inspect.js";
import {setDragSetting} from "../../src/math/motion/drag-settings.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {setInputs, setSlider} from "../../src/math/parameters.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";

function view(dsl: string) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, width: 709, dsl};
  const print = renderMathSync(m, true),
    ins = inspectMath(m, print),
    s = readSource(dsl);
  const move = (ids: string[], x: number, y: number) =>
    view(solveMotion(m, {ids, frame: ins.frame!, delta: {x, y}}).dsl);
  const at = (id: string) => ins.points[id];
  return {s, dsl, print, move, at};
}
const example = mathPresets.mathCentroid.dsl;
const near = (a: number, b: number) => assert(Math.abs(a - b) < 0.01, a + " vs " + b);
const delta = (a: ReturnType<typeof view>, b: ReturnType<typeof view>, id: string, dx: number, dy: number) => {
  near(b.at(id).x - a.at(id).x, dx);
  near(b.at(id).y - a.at(id).y, dy);
};

test("link a pair on one or both axes without a layout change, release at current positions", () => {
  const first = view(example);
  for (const axis of ["x", "y", "xy"] as const) {
    const start = view(linkCoordinates(first.s, ["B", "C"], axis));
    assert.equal(first.print.svg, start.print.svg);
    const links = coordinateLinks(start.s);
    assert.equal(links.length, axis.length);
    const moved = start.move(["B"], 23, -7);
    delta(start, moved, "A", 0, 0);
    delta(start, moved, "B", 23, -7);
    delta(start, moved, "C", axis.includes("x") ? 23 : 0, axis.includes("y") ? -7 : 0);
    delta(start, moved, "M", axis.includes("x") ? 23 : 11.5, axis.includes("y") ? -7 : -3.5);
    delta(start, moved, "G", axis.includes("x") ? 46 / 3 : 23 / 3, axis.includes("y") ? -14 / 3 : -7 / 3);
    const end = view(links.reduce((dsl, l) => releaseCoordinates(readSource(dsl), l.name), moved.dsl));
    assert.equal(end.print.svg, moved.print.svg);
    assert.doesNotMatch(end.dsl, /shift[XY]/);
    delta(end, end.move(["C"], 15, 10), "B", 0, 0);
    const multi = start.move(["B", "C"], 22, 15);
    for (const id of ["B", "C", "M"]) delta(start, multi, id, 22, 15);
  }
});

test("assemble a rectangle from independent side connections, edit a vertex and its attached midpoint", () => {
  const blank =
    mathPresets.mathBlank.dsl +
    "\n" +
    [
      "A: FreePoint(-2, -1)",
      "B: FreePoint(2, -0.9)",
      "C: FreePoint(2.15, 2)",
      "D: FreePoint(-1.8, 2.3)",
      "AB: Segment(A -> B)",
      "BC: Segment(B -> C)",
      "CD: Segment(C -> D)",
      "DA: Segment(D -> A)",
      "M: MidPoint(A, B)",
    ].join("\n");
  let dsl = blank;
  for (const [ids, axis] of [
    ["AB", "y"],
    ["BC", "x"],
    ["CD", "y"],
    ["AD", "x"],
  ] as const)
    dsl = linkCoordinates(readSource(dsl), [...ids], axis, true);
  const a = view(dsl),
    b = a.move(["B"], 17, 14);
  assert.equal(coordinateLinks(a.s).length, 4);
  for (const stage of [a, b, b.move(["M"], -11, -12)]) {
    for (const [u, v] of ["AB", "CD"]) near(stage.at(u).y, stage.at(v).y);
    for (const [u, v] of ["BC", "DA"]) near(stage.at(u).x, stage.at(v).x);
    near(stage.at("M").x, (stage.at("A").x + stage.at("B").x) / 2);
  }
  delta(a, b, "B", 17, 14);
  delta(a, b, "A", 0, 14);
  delta(a, b, "C", 17, 0);
  delta(a, b, "D", 0, 0);
  assert.deepEqual(linkableAxes(a.s, ["A", "B"]), []);
});
test("deleting group members leaves valid independent coordinates, reference counts and drag choices", () => {
  const s = readSource(example);
  const dsl = setDragSetting(s, pointMotions(s).get("G")!, ["B.x", "C.x"]);
  const linked = linkCoordinates(readSource(dsl), ["B", "C"], "x");
  assert.match(linked, /# drag G: \[@shiftX\]/);
  assert.equal(releaseCoordinates(readSource(linked), "shiftX"), dsl);
  const a = view(linked),
    b = a.move(["G"], 18, 13);
  delta(a, b, "G", 18, 0);
  delta(a, b, "B", 27, 0);
  delta(a, b, "C", 27, 0);
  const range = setSlider(b.dsl, "shiftX", {lo: -2, hi: 2, step: 0.05});
  const gone = removeRows(range, ["B"]).dsl;
  assert.doesNotMatch(gone, /shiftX|drag G|^# link/m);
  assert.equal(removeRows(range, ["B", "C"]).dsl.includes("shiftX"), false);
  const triple = linkCoordinates(s, ["A", "B", "C"], "y");
  assert.match(removeRows(triple, ["A"]).dsl, /# shiftY: B·C 세로 이동/);
});

test("an existing vertical support movement survives the horizontal coordinate link", () => {
  const dsl = [
    '@version: "1.1.0"',
    "@printWidthMm: 60",
    "@frame: x=-2,y=-2,width=8,height=6",
    "@axes: xMin=-1,xMax=5,yMin=-1,yMax=3",
    "A: FreePoint(1, 2)",
    "B: FreePoint(4, 2)",
    "AB: Segment(A -> B)",
    "P: PointOnPath(AB, t=0.25)",
    "# drag T: [A+B.y]",
    "T: Projection(P onto Axis(y))",
    "TA: Segment(T -> A)",
    "---annotations---",
    "ann_T: Annotation(T, visible=true, pointSize=2.5)",
  ].join("\n");
  const linked = view(linkCoordinates(readSource(dsl), ["A", "B"], "x"));
  assert(pointMotions(linked.s).get("T")!.drives[0].saved);
  const moved = linked.move(["T"], 16, -10);
  for (const id of ["A", "B", "P", "T"]) delta(linked, moved, id, 0, -10);
});
test("keep a referenced variable, avoid name conflicts and never rewrite an existing expression or overlap two points", () => {
  const s = readSource(example.replace("A: FreePoint", "@let: shiftX = 2\nA: FreePoint"));
  const linked = linkCoordinates(s, ["B", "C"], "x");
  assert.match(linked, /# link X: shiftX2/);
  const more = linked.replace("A: FreePoint(-0.9, 4.3)", "A: FreePoint(${shiftX2-0.9}, 4.3)");
  const dependent = more.replace("${shiftX2-0.9}", "${2*shiftX2-0.9}");
  const used = setInputs(dependent, {shiftX2: 0.2});
  const after = releaseCoordinates(readSource(used), "shiftX2");
  assert.match(after, /@let: shiftX2 = 0.2/);
  assert.doesNotMatch(after, /# link X/);
  const source = view(used),
    end = view(after);
  for (const id of ["A", "B", "C", "G", "M", "N"]) {
    const a = source.at(id),
      b = end.at(id);
    assert(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9);
  }
  assert.throws(() => linkCoordinates(readSource(used), ["A", "B"], "x"), /숫자로/);
  assert.throws(() => linkCoordinates(s, ["B", "C"], "x", true), /겹칩니다/);
  assert.throws(() => linkCoordinates(s, ["M", "A"], "xy"), /숫자로/);
  assert.throws(() => linkCoordinates(s, ["A", "A"], "xy"), /숫자로/);
  assert.throws(() => releaseCoordinates(s, "shiftX"), /다시/);
});
