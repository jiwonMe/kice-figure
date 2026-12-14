import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {coordinates} from "../../src/math/coordinates.js";
import {dialsFor} from "../../src/math/dials.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathLibrary} from "../../src/math/library.js";
import {moveHandle, type Handle} from "../../src/math/manipulate.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {connectConstant, functionConstants} from "../../src/math/motion/constants.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {mathPresets} from "../../src/math/presets.js";
import {renderMathSync} from "../../src/math/render.js";
import {readSource} from "../../src/math/source.js";
import type {MathDiagramMark, Vec} from "../../src/math/types.js";

function mark(dsl: string): MathDiagramMark {
  return {type: "mathDiagram", x: 0, y: 0, width: 750, dsl};
}
const exam = (name: string): string =>
  JSON.parse(readFileSync("examples/reference/" + name + "-F01.figure.json", "utf8")).marks[0].dsl;
const source = (rows: string) => mathPresets.mathBlank.dsl + "\n" + rows.trim() + "\n";
const view = (dsl: string) => {
  const m = mark(dsl),
    print = renderMathSync(m, true),
    inspection = inspectMath(m, print);
  const coords = coordinates(inspection.frame!, print.scene);
  const world = (id: string) => coords.world(inspection.points[id]);
  const to = (id: string, p: Vec, part: Handle["part"] = "point", shift = false) =>
    moveHandle({dsl, ...print, inspection}, {id, part}, [id], inspection.points[id], coords.canvas(p), shift, 0);
  const solve = (ids: string[], delta: Vec, drive?: string) =>
    solveMotion(m, {ids, delta, frame: inspection.frame!, drive});
  return {dsl, m, inspection, coords, points: inspection.points, world, to, solve};
};
const near = (x: number, y: number, tol = 0.001) => assert(Math.abs(x - y) < tol, x + " ≠ " + y);
const delta = (a: Vec, b: Vec, x: number, y: number, tol = 0.014) => {
  near(b.x - a.x, x, tol);
  near(b.y - a.y, y, tol);
};

test("the two coordinates of the density peak jointly control the interval, area and both projections", () => {
  const a = view(exam("2023-CSAT-math_prob-Q28"));
  const b = view(a.solve(["P"], {x: 8, y: -5}).dsl);
  delta(a.points.P, b.points.P, 8, -5);
  near(b.world("A").x * b.world("P").y, 2);
  near(b.world("B").x, b.world("P").x);
  near(b.world("C").y, b.world("P").y);
  near(b.world("A").y, 0);
  const moved = view(a.solve(["B"], {x: -12, y: -4}).dsl);
  near(moved.world("A").x * moved.world("B").x, 10);
  for (const id of ["la", "lb", "lc"]) assert.notDeepEqual(moved.inspection.labels[id], a.inspection.labels[id]);
});

test("sliding either cubic root retains two distinct shaded regions and the signed integral", () => {
  const a = view(exam("2024-JUN-math_common-Q10"));
  for (const id of ["P", "Q"]) {
    const b = view(a.solve([id], {x: 12, y: 13}).dsl);
    delta(a.points[id], b.points[id], 12, 0);
    const held = id === "P" ? "Q" : "P";
    delta(a.points[held], b.points[held], 0, 0);
    assert.equal(readSource(b.dsl).rows.filter((q) => q.kind === "FillRegion").length, 2);
    assert(b.dsl.includes("k = 12*weight/(right^3*(2*left-right))"));
  }
});

test("the shared area intersection can control both curves or just the line", () => {
  const a = view(mathPresets.mathArea.dsl);
  const b = view(a.solve(["Q"], {x: -23, y: 30}).dsl);
  delta(a.points.Q, b.points.Q, -23, 30);
  const c = view(a.solve(["Q"], {x: -12, y: -16}, "변수 slope").dsl);
  const {x, y} = c.world("Q");
  near(y, x * (4 - x));
  assert.notEqual(c.dsl, a.dsl);
  assert.equal(c.dsl.replace(/^@let: slope = .*$/m, "@let: slope = 0.5"), a.dsl);
});

test("sliding a foot translates only its source and preserves the perpendicular and the hit offset", () => {
  const a = view(mathPresets.mathTriangle.dsl);
  const result = a.solve(["H"], {x: 33, y: 12});
  const b = view(result.dsl);
  for (const id of ["B", "C"]) assert.deepEqual(b.points[id], a.points[id]);
  for (const id of ["A", "H"]) delta(a.points[id], b.points[id], 33, 0);
  near(result.error, 12);
  assert.match(b.dsl, /H: Projection\(A onto B -> C\)/);
  assert.deepEqual(a.solve(["H"], {x: 0, y: 42}).dsl, a.dsl);
  const oblique = view(
    source("A: FreePoint(0,2)\nB: FreePoint(-1,-1)\nC: FreePoint(1,1)\nH: Projection(A onto B -> C)"),
  );
  const shifted = view(oblique.solve(["H"], {x: 30, y: 0}).dsl);
  delta(oblique.points.H, shifted.points.H, 15, -15);
  near(shifted.world("A").y - shifted.world("A").x, 2);
});

test("midpoint and centroid can use shared or pinned parents without moving a common point twice", () => {
  const a = view(mathPresets.mathCentroid.dsl);
  const moved = {x: 19, y: -13};
  const b = view(a.solve(["M"], moved).dsl);
  for (const id of ["B", "C", "M"]) delta(a.points[id], b.points[id], 19, -13);
  const c = view(a.solve(["M"], moved, "B").dsl);
  delta(a.points.B, c.points.B, 38, -26);
  assert.deepEqual(a.points.C, c.points.C);
  const both = view(a.solve(["M", "G"], moved).dsl);
  for (const id of ["M", "G"]) delta(a.points[id], both.points[id], 19, -13);
  assert.match(both.dsl, /M: MidPoint\(B, C\)/);
  assert.match(both.dsl, /G: Centroid\(A, B, C\)/);
});

test("a held local parameter can drive its support without changing the default for descendants", () => {
  const a = view(
    source(`
A: FreePoint(0, 0)
B: FreePoint(3, 0)
C: Circle(center=A, radius=2)
Q: PointOnPath(C, t=0.125)
P: Division(A, B, m=2, n=1, kind=internal)
D: Division(A, B, m=2, n=1, kind=external)
T: DilatePoint(B about A, factor=0.75)
V: VectorOffset(A, ux=0, uy=1, offset=1.5)
M: MidPoint(P, Q)
`),
  );
  const study = (id: string) => studyPoint(a.m, id, a.inspection.frame!)!;
  assert.deepEqual(
    study("Q").drives.map((d) => d.name),
    ["Q", "C", "A"],
  );
  assert.deepEqual(
    study("M").drives[0].inputs.map((i) => i.owner),
    ["P", "Q"],
  );
  for (const [id, support, factor] of [
    ["P", "B", 1.5],
    ["D", "A", -1],
    ["T", "B", 4 / 3],
    ["V", "A", 1],
    ["Q", "A", 1],
  ] as const) {
    const motion = study(id);
    assert.equal(motion.drives[0].name, id);
    assert(motion.drives.some((d) => d.support && d.name === support));
    const b = view(a.solve([id], {x: 14, y: -8}, support).dsl);
    delta(a.points[id], b.points[id], 14, -8);
    delta(a.points[support], b.points[support], 14 * factor, -8 * factor);
    const baseline = (s: string) => s.split("\n").filter((line) => !line.startsWith(support + ":"));
    assert.deepEqual(baseline(a.dsl), baseline(b.dsl));
  }
  const b = view(a.solve(["Q"], {x: 7, y: -7}, "C").dsl);
  delta(a.points.Q, b.points.Q, 7, -7);
  assert.equal(b.dsl.replace(/radius=[0-9.]+/, "radius=2"), a.dsl);
  const d = a.solve(["P"], {x: 9, y: -11});
  assert.equal(d.dsl.replace(/m=[0-9.]+, n=1, kind=internal/, "m=2, n=1, kind=internal"), a.dsl);
});

test("a projection whose horizontal slider cancels translates the whole segment, even on first drag", () => {
  const dsl = readFileSync("test/math/fixtures/projected-slider.kicedraw", "utf8");
  const a = view(dsl);
  const motion = studyPoint(a.m, "T", a.inspection.frame!)!;
  assert.deepEqual(
    motion.drives.map((g) => g.name),
    ["A · B", "A", "B"],
  );
  assert.equal(motion.drives[0].inputs[0].peer, "B");
  near(Math.abs(motion.drives[0].axis!.y), 1);
  for (const choice of [undefined, "P", "A · B"]) {
    const b = view(a.solve(["T"], {x: 11, y: -24}, choice).dsl);
    for (const id of ["A", "B", "P", "T"]) delta(a.points[id], b.points[id], 0, -24);
    assert.match(b.dsl, /P: PointOnPath\(AB,t=0\.25\)/);
    assert.match(b.dsl, /T: Projection\(P onto Axis\(y\)\)/);
  }
  const b = view(a.solve(["T"], {x: 0, y: 8}, "A").dsl);
  delta(a.points.T, b.points.T, 0, 8);
  delta(a.points.A, b.points.A, 0, 8 / 0.75);
  delta(a.points.B, b.points.B, 0, 0);
  const c = view(a.solve(["P"], {x: -14, y: 9}, "A · B").dsl);
  for (const id of ["A", "B", "P"]) delta(a.points[id], c.points[id], -14, 9);
  delta(a.points.T, c.points.T, 0, 9);
  // A valid horizontal t must not switch to the support on a vertical drag.
  assert.equal(a.solve(["P"], {x: 0, y: 13}).dsl, dsl);
});

test("the centre of a circle drives a chord midpoint after the common radius cancels", () => {
  const a = view(
    source(`
C: FreePoint(1,0.5)
c: Circle(center=C, radius=2)
P: Intersect(c,Axis(x),index=1)
Q: Intersect(c,Axis(x),index=0)
M: MidPoint(P,Q)
`),
  );
  const motion = studyPoint(a.m, "M", a.inspection.frame!)!;
  assert.deepEqual(
    motion.drives.map((g) => g.name),
    ["C"],
  );
  const b = view(a.solve(["M"], {x: -18, y: 9}).dsl);
  for (const k of ["P", "Q", "M", "C"]) delta(a.points[k], b.points[k], -18, 0);
  assert.equal(b.dsl.replace(/^C: .*$/m, "C: FreePoint(1,0.5)"), a.dsl);
});

test("a symbolic path position can be preserved while changing the circle or its centre", () => {
  const a = view(
    source("@let: pos = 0.25\nC: FreePoint(1,1)\nc: Circle(center=C,radius=2)\nP: PointOnPath(c,t=${pos})"),
  );
  const motion = studyPoint(a.m, "P", a.inspection.frame!)!;
  assert.deepEqual(
    motion.drives.map((g) => g.name),
    ["변수 pos", "c", "C"],
  );
  const b = view(a.solve(["P"], {x: 8, y: -11}, "C").dsl);
  for (const k of ["P", "C"]) delta(a.points[k], b.points[k], 8, -11);
  assert.equal(b.dsl.replace(/^C: .*$/m, "C: FreePoint(1,1)"), a.dsl);
  const staticHeight = view(
    source('g: Function("2", xMin=1, xMax=3)\nF: PointOnPath(g,t=0)\nT: Projection(F onto Axis(y))'),
  );
  const fixed = studyPoint(staticHeight.m, "T", staticHeight.inspection.frame!)!;
  assert(fixed.fixed);
  assert.deepEqual(
    fixed.constants?.map((item) => item.text),
    ["2"],
  );
  const joined = view(connectConstant(staticHeight.dsl, fixed.constants![0]));
  const higher = view(joined.solve(["T"], {x: 18, y: -13}).dsl);
  for (const k of ["T", "F"]) delta(staticHeight.points[k], higher.points[k], 0, -13);
});

test("the endpoints of piecewise branches keep their intervals, heights and tick labels", () => {
  const level = view(exam("2024-SEP-math_common-Q04"));
  const rank = (id: string) => studyPoint(level.m, id, level.inspection.frame!)!.drives[0].inputs.map((v) => v.field);
  assert.deepEqual(rank("T"), ["cap"]);
  assert.deepEqual(rank("A"), ["span", "mid"]);
  assert.deepEqual(rank("F"), ["stretch", "cap"]);
  const raised = view(level.solve(["T"], {x: 18, y: -13}).dsl);
  for (const k of ["T", "F"]) delta(level.points[k], raised.points[k], 0, -13, 0.55);
  delta(level.points.E, raised.points.E, 0, 0);
  const left = view(level.solve(["B"], {x: -17, y: 12}).dsl);
  near(left.world("B").x, left.world("A").x);
  near(left.world("B").y, left.world("C").y);
  assert(left.world("B").x < -2 && left.world("B").y < -2);
  near(left.world("A").y, 1);
  near(left.world("C").x, 0);
  assert.match(left.dsl, /tick6: Text\(.*text="\$-\$\{depth\}\$"/);
});

test("the angular control keeps its geometric locus and rejects an ineffective centre", () => {
  const a = view(mathPresets.mathSemicircle.dsl);
  for (const anchor of ["A", "O"]) {
    const next = view(a.solve(["P"], {x: -13, y: 7}, anchor).dsl);
    delta(a.points.P, next.points.P, -13, 7);
    assert.equal(
      next.dsl.replace(
        new RegExp("^" + anchor + ": .*$", "m"),
        a.dsl.split("\n").find((s) => s.startsWith(anchor + ":"))!,
      ),
      a.dsl,
    );
  }
  const b = view(a.dsl.replace("angle=114", "angle=0"));
  const point = studyPoint(b.m, "P", b.inspection.frame!)!;
  assert(point.drives.some((g) => g.name === "A"));
  assert(!point.drives.some((g) => g.name === "O"));
});

test("dragging a translated exam corner resizes both adjacent sides while holding the opposite vertex still", () => {
  const a = view(exam("2026-JUN-math_geo-Q30"));
  const studied = studyPoint(a.m, "D", a.inspection.frame!)!;
  const all = studied.drives[0];
  assert.equal(all.axis, null);
  assert.deepEqual(all.inputs.map((v) => v.field).sort(), ["base", "height"]);
  assert.deepEqual(
    dialsFor(a.dsl, ["D"])
      .numbers.slice(0, 2)
      .map((q) => q.chip)
      .sort(),
    ["너비", "높이"],
  );
  const b = view(a.solve(["D"], {x: -35, y: 16}).dsl);
  for (const [id, dx, dy] of [
    ["D", -35, 16],
    ["A", 0, 16],
    ["C", -35, 0],
    ["B", 0, 0],
  ] as const) {
    delta(a.points[id], b.points[id], dx, dy);
  }
  const c = view(a.solve(["D"], {x: -25, y: 8}, "변수 base").dsl);
  delta(a.points.D, c.points.D, -25, 0);
  assert.equal(c.dsl.replace(/^@let: base = .*$/m, "@let: base = 8"), a.dsl);
});

test("a linked vector keeps both the length and the independent direction of the rhombus", () => {
  const a = view(exam("2027-JUN-math_geo-Q27"));
  for (const id of ["A", "C"]) {
    const studied = studyPoint(a.m, id, a.inspection.frame!)!;
    assert.equal(studied.drives[0].axis, null);
    assert.deepEqual(studied.drives[0].inputs.map((v) => v.field).sort(), ["diagonal", "side"]);
    const next = view(a.solve([id], {x: 8, y: 16}).dsl);
    delta(a.points[id], next.points[id], 8, 16);
    delta(a.points.O, next.points.O, 0, 0);
    delta(a.points.B, next.points.B, 0, 32);
    assert.match(next.dsl, /C: TranslatePoint\(O by A -> B\)/);
  }
});

test("opting in to one literal keeps both intersection branches, midpoint and projection intact", () => {
  const a = view(mathLibrary.find((q) => q.code === "TRI-05")!.dsl);
  for (const id of ["A", "B", "M"]) {
    const before = studyPoint(a.m, id, a.inspection.frame!)!;
    assert(before.fixed);
    assert.deepEqual(
      before.constants?.map((q) => q.text),
      ["0.55"],
    );
  }
  const choice = studyPoint(a.m, "A", a.inspection.frame!)!.constants![0];
  const b = view(connectConstant(a.dsl, choice));
  assert.equal(studyPoint(b.m, "A", b.inspection.frame!)!.fixed, false);
  for (const id of ["A", "B", "M", "H"]) delta(a.points[id], b.points[id], 0, 0);
  const c = view(b.solve(["A"], {x: 12, y: -14}).dsl);
  assert(c.world("A").y > a.world("A").y);
  near(c.world("A").y, c.world("B").y);
  near(c.world("A").x + c.world("B").x, Math.PI);
  near(c.world("M").x, Math.PI / 2);
  delta(a.points.H, c.points.H, 0, 0);
  assert.equal(c.dsl.replace(/^@let: coef_g = .*$/m, "@let: coef_g = 0.55"), b.dsl);
  assert.throws(() => connectConstant(c.dsl, choice), /함수식이 바뀌었/);
});

test("the first deliberate drag can promote a sole active literal in a single reversible edit", () => {
  const doc = view(mathLibrary.find((q) => q.code === "TRI-05")!.dsl);
  for (const id of ["A", "B", "M"]) {
    const study = studyPoint(doc.m, id, doc.inspection.frame!, {zoom: 1})!;
    assert(study.prospective?.locus?.arms.length);
    const frame = doc.inspection.frame!,
      delta = {x: id === "A" ? 14 : id === "B" ? -14 : 0, y: -10};
    const fast = solveMotion(doc.m, {ids: [id], frame, delta, constant: "discover"});
    const measured = solveMotion(doc.m, {ids: [id], frame, delta, constant: study.constants![0]});
    assert.equal(measured.dsl, fast.dsl);
    assert.match(fast.detail, /^g의 0.55 → /);
    const moved = view(fast.dsl);
    assert(moved.world("A").y > doc.world("A").y);
    near(moved.world("A").x + moved.world("B").x, Math.PI);
    near(moved.world("M").y, moved.world("B").y);
    assert.equal(
      fast.dsl.replace(/^@let: coef_g = .*$/m, "@let: coef_g = 0.55"),
      connectConstant(doc.dsl, study.constants![0]),
    );
    assert.equal(solveMotion(doc.m, {ids: [id], frame, delta: {x: 0, y: 0}, constant: "discover"}).dsl, doc.dsl);
  }
  const noMove = solveMotion(doc.m, {
    ids: ["M"],
    frame: doc.inspection.frame!,
    delta: {x: 15, y: 0},
    constant: "discover",
  });
  assert.equal(noMove.dsl, doc.dsl);
});
test("ambiguity preserves the untouched source until a particular coefficient is picked", () => {
  const doc = view(readFileSync("test/math/fixtures/two-coefficients.kicedraw", "utf8"));
  const frame = doc.inspection.frame!;
  const study = studyPoint(doc.m, "P", frame, {zoom: 1})!;
  assert(!study.prospective);
  assert.deepEqual(
    study.constants?.map((c) => c.text),
    ["2", "1"],
  );
  const target = {ids: ["P"], frame, delta: {x: 16, y: 4}};
  const ask = solveMotion(doc.m, {...target, constant: "discover"});
  assert(ask.choose);
  assert.equal(ask.dsl, doc.dsl);
  for (const item of study.constants!) {
    const moved = view(solveMotion(doc.m, {...target, constant: item}).dsl);
    delta(doc.points.P, moved.points.P, 16, 0);
    assert.equal(
      moved.dsl.replace(/^@let: (coef_f\d*) = .*$/m, "@let: $1 = " + item.text),
      connectConstant(doc.dsl, item),
    );
  }
  const fixed = view(source('f: Function("x^2-2*x", xMin=-1, xMax=3)\nP: Intersect(f,Axis(x),index=0)'));
  assert.throws(() => solveMotion(fixed.m, {...target, frame: fixed.inspection.frame!, constant: "discover"}), /조건/);
});

test("linking a slope after the intercept keeps both inputs distinct and preserves the measured point", () => {
  const a = view(readFileSync("test/math/fixtures/two-coefficients.kicedraw", "utf8"));
  const id = "P";
  const first = studyPoint(a.m, id, a.inspection.frame!)!.constants!.find((c) => c.text === "1")!;
  const b = view(connectConstant(a.dsl, first));
  const hover = studyPoint(b.m, id, b.inspection.frame!)!;
  assert(!hover.fixed && !hover.constants && !hover.prospective);
  const menu = studyPoint(b.m, id, b.inspection.frame!, {zoom: 1, inspectConstants: true})!;
  assert.deepEqual(
    menu.drives.map((d) => d.name),
    hover.drives.map((d) => d.name),
  );
  assert(!menu.prospective);
  assert.deepEqual(
    menu.constants!.map((c) => c.text),
    ["2"],
  );
  const c = view(connectConstant(b.dsl, menu.constants![0]));
  delta(a.points.P, c.points.P, 0, 0);
  const both = studyPoint(c.m, id, c.inspection.frame!)!;
  const singles = both.drives.filter((d) => d.inputs.length === 1);
  assert.equal(singles.length, 2);
  assert.notEqual(singles[0].caption, singles[1].caption);
  for (const [name, other] of [
    ["coef_f", "coef_f2 = 1"],
    ["coef_f2", "coef_f = 2"],
  ]) {
    const d = view(c.solve([id], {x: 13, y: 3}, "변수 " + name).dsl);
    delta(a.points.P, d.points.P, 13, 0);
    assert(d.dsl.includes("@let: " + other + "\n"));
  }
});
test("a local path slider can independently change the curve without giving up its parameter", () => {
  const a = view(source('f: Function("x^2+2", xMin=-2,xMax=2)\nP: PointOnPath(f,t=0.6)'));
  const menu = studyPoint(a.m, "P", a.inspection.frame!, {zoom: 1, inspectConstants: true})!;
  assert.equal(menu.local, "path");
  assert(!menu.prospective);
  assert.deepEqual(
    menu.constants!.map((c) => c.text),
    ["2"],
  );
  const b = view(connectConstant(a.dsl, menu.constants![0]));
  const info = studyPoint(b.m, "P", b.inspection.frame!)!;
  assert(!info.drives[0].support);
  const guide = info.drives.find((q) => q.support)!;
  const c = view(b.solve(["P"], {x: 10, y: 11}, guide.name).dsl);
  delta(a.points.P, c.points.P, 0, 11);
  assert(c.dsl.includes("t=0.6"));
});

test("deep supports leave a rotation local by default and can relocate its original anchor alone", () => {
  const a = view(mathLibrary.find((q) => q.code === "SEQ-04")!.dsl);
  const m = studyPoint(a.m, "Q", a.inspection.frame!)!;
  assert.equal(m.drives[0].name, "Q");
  assert(m.drives.some((q) => q.name === "A" && q.support));
  const b = view(a.solve(["Q"], {x: 15, y: 6}, "A").dsl);
  delta(a.points.Q, b.points.Q, 15, 6);
  assert.equal(b.dsl.replace(/^A: .*$/m, a.dsl.match(/^A: .*$/m)![0]), a.dsl);
});
test("the product of lengths in the two inline circles of 2024 question 13 moves D alone", () => {
  const a = view(exam("2024-CSAT-math_common-Q13"));
  const m = studyPoint(a.m, "D", a.inspection.frame!)!;
  const p = m.drives.find((q) => q.name === "변수 p")!;
  assert(p.support && p.axis);
  assert.equal(p.caption, "AD × CD");
  const b = view(a.solve(["D"], {x: p.axis.x * 8, y: p.axis.y * 8}, p.name).dsl);
  assert(Math.hypot(b.points.D.x - a.points.D.x, b.points.D.y - a.points.D.y) > 6);
  for (const id of ["A", "B", "C"]) delta(a.points[id], b.points[id], 0, 0);
  const len = (id: string) => Math.hypot(b.world(id).x - b.world("D").x, b.world(id).y - b.world("D").y);
  near(len("A") * len("C"), Number(b.dsl.match(/^@let: p = (.*)$/m)![1]));
  assert.equal(b.dsl.replace(/^@let: p = .*$/m, "@let: p = 9"), a.dsl);
});
test("a shared origin stays available behind projected vertices without stealing the default radius", () => {
  const a = view(exam("2023-CSAT-math_geo-Q30"));
  const m = studyPoint(a.m, "Q", a.inspection.frame!)!;
  assert.equal(m.drives[0].name, "변수 radius");
  for (const key of ["originX", "originY"]) {
    const d = m.drives.find((q) => q.name === "변수 " + key)!;
    assert(d.support);
    const b = view(a.solve(["Q"], {x: 5, y: -8}, d.name).dsl);
    for (const id of ["Q", "P", "R", "O"])
      delta(a.points[id], b.points[id], key === "originX" ? 5 : 0, key === "originY" ? -8 : 0);
  }
});
test("solid and hidden sections of one filled curve move together, unrelated constants stay separate", () => {
  const a = view(mathLibrary.find((q) => q.code === "GE30")!.dsl);
  const menu = studyPoint(a.m, "A", a.inspection.frame!, {zoom: 1, inspectConstants: true})!;
  const c = menu.constants![0];
  assert.deepEqual(c.sections, ["rim"]);
  const linked = view(connectConstant(a.dsl, c));
  const b = view(linked.solve(["A"], {x: 6, y: 0}, "변수 " + c.variable).dsl);
  delta(a.points.A, b.points.A, 6, 0);
  const s = readSource(b.dsl);
  assert.deepEqual(s.byId.get("lip")!.positional, s.byId.get("rim")!.positional);
  assert.equal(s.byId.get("rim")!.fields.tMin, "-0.3391252");
  assert.equal(s.byId.get("disc")!.fields.boundaries, '"rim lip"');
  const unfilled = a.dsl.replace(/^disc: .*$/m, "");
  assert(!functionConstants(readSource(unfilled), "A")[0].sections);
  const separate = a.dsl.replace("tMin=3.4807179", "tMin=4");
  assert(!functionConstants(readSource(separate), "A")[0].sections);
  assert.throws(() => connectConstant(separate, c), /경계/);
});

test("coefficient choices exclude powers, named inputs, branch indices, bounds and ineffective terms", () => {
  const a = view(
    source('f: Function("x^2-2*x", xMin=-1,xMax=3)\nP: Intersect(f,Axis(x),index=0)\nQ: Intersect(f,Axis(x),index=1)'),
  );
  assert(!studyPoint(a.m, "P", a.inspection.frame!)!.constants?.length);
  const c = studyPoint(a.m, "Q", a.inspection.frame!)!.constants!;
  assert.deepEqual(
    c.map((q) => q.text),
    ["2"],
  );
  assert.equal(c[0].start, 4);
  const custom = readSource(
    source(
      '@let: coef_f = 1\nf: Function("x^2+${coef_f/2}*x+1e-2+1e-2", xMin=-3, xMax=5)\nI: Intersect(f,Axis(y),index=0)',
    ),
  );
  const choices = functionConstants(custom, "I");
  assert.deepEqual(
    choices.map((q) => q.text),
    ["1e-2", "1e-2"],
  );
  assert.equal(choices[0].variable, "coef_f2");
  const dsl = connectConstant(custom.lines.join("\n"), choices[1]);
  assert(dsl.includes("x^2+${coef_f/2}*x+1e-2+(${coef_f3})"));
});

test("solver probes distinguish true motion from values that cancel in constructions", () => {
  const flat = view(source('g: Function("2", xMin=1,xMax=3)\nF: PointOnPath(g,t=0)\nT: Projection(F onto Axis(y))'));
  assert.equal(studyPoint(flat.m, "T", flat.inspection.frame!)!.fixed, true);
  const noBranch = view(source('f: Function("x^2-1",xMin=-3,xMax=3)\nQ: Intersect(Axis(x),f,index=1)'));
  assert(pointMotions(readSource(noBranch.dsl)).get("Q")!.fixed);
  assert.throws(() => noBranch.solve(["Q"], {x: 10, y: 18}));
  // Changing an interval alone cannot move the common point of f
  // and the axis if the value of f(0) is fixed.
  const invariant = view(exam("2023-SEP-math_calc-Q29"));
  assert(studyPoint(invariant.m, "I", invariant.inspection.frame!)!.fixed);
});

test("P and Q can re-anchor the log pair and R keeps the centroid on y=2x", () => {
  const exact = view(exam("2027-CSAT-math_common-Q14"));
  near(exact.world("Q").x, -1);
  near(exact.world("P").x, 5);
  near(exact.world("R").x, 1.5);
  near(exact.world("R").y, 8);
  const sum = (v: ReturnType<typeof view>) => ["P", "Q", "R"].reduce((a, k) => a + v.world(k).y - 2 * v.world(k).x, 0);
  for (const [id, changes, dx, dy] of [
    ["P", ["px", "py"], 7, -6],
    ["Q", ["qx", "qy"], -6, -6],
    ["R", ["r"], 5, -10],
  ] as const) {
    const active = studyPoint(exact.m, id, exact.inspection.frame!)!;
    assert.deepEqual(
      active.drives[0].inputs.map((v) => v.field),
      changes,
    );
    const after = view(exact.solve([id], {x: dx, y: dy}).dsl);
    assert.match(after.dsl, /@solve: a = root\(1.01, 2;/);
    assert.notEqual(after.dsl, exact.dsl);
    near(sum(after), 0);
    const strip = (t: string) => t.replace(new RegExp("^@let: (" + changes.join("|") + ") = .*$", "gm"), "");
    assert.equal(strip(after.dsl), strip(exact.dsl));
    for (const k of ["P", "Q"]) if (k !== id) delta(exact.points[k], after.points[k], 0, 0, 0.0001);
  }
});

test("exact angles, dependent input chains and roots remain formulas; only independent variables change", () => {
  const a = view(
    source(
      "@let: a = 4 # 길이의 제곱\n@solve: t = root(0,4; t^2-a)\n@let: u = t/2\nP: FreePoint(%{t},%{u})\nQ: FreePoint(%{u},1)".replaceAll(
        "%{",
        "$" + "{",
      ),
    ),
  );
  const next = a.solve(["P"], {x: 30, y: -15});
  const b = view(next.dsl);
  delta(a.points.P, b.points.P, 30, -15);
  delta(a.points.Q, b.points.Q, 15, 0);
  assert.equal(b.dsl.replace(/^@let: a = [\d.]+/m, "@let: a = 4"), a.dsl);
  const mixed = view(a.solve(["Q"], {x: 16, y: 11}).dsl);
  delta(a.points.Q, mixed.points.Q, 16, 11);
  assert.match(mixed.dsl, /Q: FreePoint\(\$\{u\}, /);
  const sample = view(exam("2028-SAMPLE-math_sample-Q17"));
  assert.deepEqual(
    pointMotions(readSource(sample.dsl))
      .get("P")!
      .drives.map((g) => g.name),
    ["변수 a"],
  );
  const nextExam = sample.solve(["P"], {x: -10, y: 77});
  assert.equal(nextExam.dsl.replace(/^@let: a = [\d.]+/m, "@let: a = 2"), sample.dsl);
  assert.notEqual(nextExam.dsl, sample.dsl);
  const right = view(sample.solve(["R"], {x: 18, y: 2}).dsl);
  near(right.world("R").y, 0);
  assert(right.world("R").x > 2);
  assert.equal(right.dsl.replace(/^@let: b = [\d.]+/m, "@let: b = 2"), sample.dsl);
  delta(sample.points.P, right.points.P, 0, 0);
  near(right.world("Q").y, 1 - right.world("Q").x / right.world("R").x);
  const edge = view(exam("2027-SEP-math_calc-Q26"));
  const changed = view(edge.solve(["P"], {x: 10, y: 13}).dsl);
  assert.equal(changed.dsl.replace(/^@let: a = [\d.]+/m, "@let: a = 1"), edge.dsl);
  assert.notEqual(changed.dsl, edge.dsl);
});

test("offset, direction, tangent, depth and external division grips preserve their construction type", () => {
  const a = view(
    source(
      [
        "O: FreePoint(0,0)",
        "B: FreePoint(2,0)",
        "d: DirectionalOffset(B,O -> B,offset=1)",
        "v: VectorOffset(O, ux=3,uy=4,offset=-1)",
        "p: Point3D(O, x=1,y=1,z=1)",
        "c: Circle(center=O,through=B)",
        "t: PointOnPath(c,t=0.25)",
        "q: TangentLine(t on c, offset=-1)",
        "r: Division(O,B,m=3,n=1,kind=external)",
        "l: Division(O,B,m=1,n=3,kind=external)",
        "e: ArcEnd(center=O,radiusPoint=B,angle=1.5707963267948966)",
      ].join("\n"),
    ),
  );
  const aim = (id: string, x: number, y: number, part?: Handle["part"]) => view(a.to(id, {x, y}, part));
  const b = aim("d", 1.5, 2);
  near(b.world("d").x, 1.5);
  near(b.world("d").y, 0);
  assert.match(b.dsl, /offset=-0\.5/);
  const v = aim("v", 1.2, 1.6);
  assert.match(v.dsl, /ux=3, uy=4, offset=2/);
  const spin = aim("v", 0.8, -0.6, "direction");
  near(spin.world("v").x, 0.8);
  near(spin.world("v").y, -0.6);
  near(+readSource(spin.dsl).byId.get("v")!.fields.offset, -1);
  const t = aim("q", 2, 3);
  near(t.world("q").x, 2);
  near(t.world("q").y, 2);
  near(aim("r", 4, 2).world("r").x, 4);
  near(aim("l", -2, 1).world("l").x, -2);
  assert(aim("l", 1, 1).world("l").x < 0);
  const p = a.world("p");
  const plane = aim("p", 3, 2);
  near(+readSource(plane.dsl).byId.get("p")!.fields.y, 1);
  const depth = aim("p", p.x + 0.5, p.y + 0.5, "depth");
  const f = readSource(depth.dsl).byId.get("p")!.fields;
  near(+f.y, 1 + Math.SQRT2);
  assert.equal(f.x, "1");
  assert.equal(f.z, "1");
  const angle = dialsFor(a.dsl, ["e"]).numbers.find((d) => d.name === "회전각 °")!;
  near(angle.value, 90);
  near(view(angle.set(180)).world("e").x, -2);
});

test("unframed charts use the printed axes even under hatching and with a single input point", () => {
  for (const code of ["CAL-03", "CAL-05", "CAL-06"]) {
    const chart = view(mathLibrary.find((x) => x.code === code)!.dsl);
    assert(chart.inspection.frame);
    if (code !== "CAL-05") {
      near(chart.world("A").x, -1);
      near(chart.world("A").y, 0);
    } else {
      near(chart.world("P").x, 3);
      near(chart.world("P").y, -2);
      const next = view(chart.solve(["T"], {x: 9, y: 11}).dsl);
      assert.match(next.dsl, /@frame:/);
      assert.notEqual(next.world("T").x, chart.world("T").x);
    }
  }
});

test("a lone center on an unframed sheet leaves its slider and projections editable at print scale", () => {
  const dsl = [
    '@version: "1.1.0"',
    "@printWidthMm: 60",
    "O: FreePoint(4, -3)",
    "c: Circle(center=O, radius=3)",
    "P: PointOnPath(c, t=0.125)",
    "H: Projection(P onto Axis(x))",
    "---annotations---",
    "hide: Annotation(O, visible=false)",
  ].join("\n");
  const a = view(dsl);
  const printed = renderMathSync(a.m, true);
  assert(!readSource(a.dsl).frame);
  near(a.world("P").x, 4 + 3 * Math.SQRT1_2);
  near(a.world("P").y, -3 + 3 * Math.SQRT1_2);
  const p = a.points.P;
  const dot = printed.scene.items.find((q) => q.kind === "path" && q.d.includes("A"));
  assert(dot?.kind === "path");
  const ink = dot.d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  near(ink[0] + ink[2], a.points.O.x);
  near(ink[1], a.points.O.y);
  near(ink[2], Math.hypot(p.x - a.points.O.x, p.y - a.points.O.y));
  const b = view(a.solve(["H"], {x: 12, y: 0}).dsl);
  assert(readSource(b.dsl).frame);
  delta(a.points.O, b.points.O, 0, 0);
  delta(a.points.H, b.points.H, 12, 0);
  near(b.world("P").x, b.world("H").x);
  near(Math.hypot(b.world("P").x - 4, b.world("P").y + 3), 3);
});

test("multi-selection honours independent driver choices instead of restoring both default midpoints", () => {
  const a = view(mathPresets.mathCentroid.dsl);
  const change = solveMotion(a.m, {
    ids: ["M", "N"],
    frame: a.inspection.frame!,
    delta: {x: 14, y: 6},
    drives: {M: "B", N: "A"},
  });
  const b = view(change.dsl);
  for (const id of ["M", "N"]) delta(a.points[id], b.points[id], 14, 6);
  for (const id of ["A", "B"]) delta(a.points[id], b.points[id], 28, 12);
  delta(a.points.C, b.points.C, 0, 0);
});

test("a projection with an inert slider keeps a reachable group drive even alongside an unrelated free point", () => {
  const dsl = readFileSync("test/math/fixtures/projected-slider.kicedraw", "utf8").replace(
    "---annotations---",
    "C: FreePoint(3, 1)\n---annotations---",
  );
  const a = view(dsl),
    b = view(a.solve(["T", "C"], {x: 10, y: -11}).dsl);
  for (const id of ["T", "P", "A", "B"]) delta(a.points[id], b.points[id], 0, -11);
  delta(a.points.C, b.points.C, 10, -11);
  assert.match(b.dsl, /P: PointOnPath\(AB,t=0\.25\)/);
});

test("overlapping segment translations share one displacement, independent of selection order", () => {
  const a = view(
    source(`
A: FreePoint(-3, 0)
B: FreePoint(0, 2)
C: FreePoint(3, 0)
ab: Segment(A -> B)
bc: Segment(B -> C)
P: PointOnPath(ab, t=0.3)
Q: PointOnPath(bc, t=0.75)
`),
  );
  for (const ids of [
    ["P", "B", "Q"],
    ["Q", "P", "B"],
    ["B", "Q", "P"],
  ]) {
    const change = solveMotion(a.m, {
      ids,
      frame: a.inspection.frame!,
      delta: {x: -11, y: 14},
      drives: {P: "A · B", Q: "B · C"},
    });
    const b = view(change.dsl);
    for (const id of ["A", "B", "C", "P", "Q"]) delta(a.points[id], b.points[id], -11, 14);
    assert.equal(readSource(b.dsl).byId.get("P")!.fields.t, "0.3");
    assert.equal(readSource(b.dsl).byId.get("Q")!.fields.t, "0.75");
  }
});
