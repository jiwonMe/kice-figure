import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderMathSync} from "../../src/math/render.js";
import {inspectMath} from "../../src/math/inspect.js";
import {mathEntry} from "../../src/math/library.js";
import {mathPresets} from "../../src/math/presets.js";
import {coordinates, length} from "../../src/math/coordinates.js";
import {readSource} from "../../src/math/source.js";
import {pointMotions} from "../../src/math/motion/inputs.js";
import {studyPoint} from "../../src/math/motion/study.js";
import {pointIntent} from "../../src/math/motion/intent.js";
import {solveMotion} from "../../src/math/motion/solve.js";
import {dragSnaps} from "../../src/math/snapping/drag.js";
import {mathBoundaries} from "../../src/math/snapping/boundaries.js";
import {affectedByDrag} from "../../src/math/snapping/dependencies.js";
import {findSnap} from "../../src/graphics/snap/pick.js";
import type {Vec} from "../../src/math/types.js";
const fixture = readFileSync("test/math/fixtures/snap-sheet.kicedraw", "utf8");
const v = (x: number, y: number) => ({x, y});
function sheet(dsl = fixture, z = 1) {
  const m = {type: "mathDiagram" as const, x: 0, y: 0, dsl, width: 710};
  const printed = renderMathSync(m, true);
  const inspection = inspectMath(m, printed),
    scene = printed.scene;
  const src = readSource(dsl),
    frame = inspection.frame!,
    view = {dsl, inspection, scene};
  const guide = mathBoundaries(src, view, z);
  const c = coordinates(frame, scene);
  const world = (id: string) => c.world(inspection.points[id]);
  const point = (x: number, y: number) => c.canvas(v(x, y));
  const query = (p: Vec) => findSnap(guide, p, z);
  function sample(id: string, ids = [id], drive?: string) {
    const motions = pointMotions(src);
    motions.set(id, studyPoint(m, id, frame, {zoom: z, drive})!);
    const from = inspection.points[id];
    const drivers = drive ? new Map([[id, drive]]) : new Map<string, string>();
    const adjust = dragSnaps(src, view, z, guide, motions, ids, drivers, id)!;
    function move(p: Vec, shift = false) {
      const hit = adjust(from, p, {shift});
      assert(hit, id + " did not snap");
      const input = pointIntent(
        src,
        motions,
        view,
        {id, part: "point"},
        ids,
        drive,
        from,
        hit.to,
        false,
        0,
        z,
        drivers,
      );
      const next = sheet(typeof input === "string" ? input : solveMotion(m, input).dsl, z);
      const error = length(next.inspection.points[hit.id], hit.snap.at) * z;
      assert(error < 0.01, "distance after rendering " + error);
      return {hit, next};
    }
    return {move, from, adjust, affected: affectedByDrag(src, motions, ids, drivers)};
  }
  return {dsl, scene, inspection, world, point, query, sample, guide};
}

test("CAL-10 catches the crossing in a dash gap without changing the printed guide", () => {
  const original = mathEntry("CAL-10")!.dsl;
  const dashed = sheet(original);
  const solid = sheet(original.replace(", lineDash=[4,4]", ""));
  assert.notDeepEqual(dashed.scene.items, solid.scene.items);
  const pair = dashed.guide.filter((item) => item.id === "f" || item.id === "h");
  for (const zoom of [0.5, 1, 8]) {
    const snap = findSnap(pair, dashed.inspection.points.Q, zoom);
    assert.equal(snap?.kind, "intersection");
    assert(length(snap.at, dashed.point(1, 1)) < 0.02);
  }
  assert.equal(dashed.inspection.paths.h, solid.inspection.paths.h);
});

test("a point constrained to a full ellipse meets the upper crossing of a dashed segment at 1000%", () => {
  const ellipse = readFileSync("test/math/fixtures/snap-ellipse.kicedraw", "utf8").replace(
    "FreePoint(1.15, 1.67)",
    "PointOnPath(e, t=0.165)",
  );
  const drawing = sheet(ellipse, 10);
  const y = 2 * Math.sqrt(1 - (1.27 / 3) ** 2);
  const {hit, next} = drawing.sample("P").move(drawing.point(1.272, y + 0.003));
  assert.equal(hit.snap.kind, "intersection");
  assert.match(next.dsl, /P: PointOnPath\(e, t=/);
  assert(length(next.world("P"), v(1.27, y)) < 0.00002);
});

test("a point on a graph with a computed domain can meet the dashed diagonal without leaving the graph", () => {
  const dsl = mathEntry("CAL-10")!.dsl.replace("---annotations---", "W: PointOnPath(f, t=0.6)\n---annotations---");
  const drawing = sheet(dsl, 8);
  const {hit, next} = drawing.sample("W").move(drawing.point(1.001, 1));
  assert.equal(hit.snap.kind, "intersection");
  assert.deepEqual(
    hit.snap.contacts.map(({target}) => target.id),
    ["f", "h"],
  );
  assert.match(next.dsl, /W: PointOnPath\(f, t=/);
  assert(length(next.world("W"), v(1, 1)) < 0.0001);
});

test("a free point snaps to both kinds of intersection or a shape, including the negative-y half of the circle", () => {
  const {point, sample} = sheet();
  const {move} = sample("P");
  for (const [a, b, x, y] of [
    [0.035, 0.47, 0, 0.5],
    [-1.52, -1.46, -1.5, -1.5],
    [1.46, -1.49, 1.5, -1.5],
  ]) {
    const {hit, next} = move(point(a, b));
    assert.equal(hit.snap.kind, "intersection");
    assert.deepEqual(next.world("P"), v(x, y));
    assert.match(next.dsl, /P: FreePoint/);
  }
  assert.deepEqual(move(point(1.22, -2.415)).next.world("P"), v(1.2, -2.4));
  assert.deepEqual(move(point(1.02, 0.96)).next.world("P"), v(1, 1));
});

test("arc and line-constrained points snap to reachable crossings without modifying the construction rules", () => {
  const drawing = sheet();
  const {move} = drawing.sample("Q");
  const {hit, next} = move(drawing.point(1.75, -1.47));
  assert.deepEqual(
    hit.snap.contacts.map((c) => c.target.id),
    ["c", "EF"],
  );
  assert.match(next.dsl, /Q: PointOnPath\(c, t=0\)/);
  const foot = sheet(fixture.replace("---annotations---", "H: Projection(P onto A -> B)\n---annotations---"));
  const h = foot.sample("H");
  const res = h.move(foot.point(0.04, 0.51));
  assert.equal(res.hit.snap.kind, "intersection");
  assert.deepEqual(res.next.world("H"), v(0, 0.5));
  assert.match(res.next.dsl, /H: Projection\(P onto A -> B\)/);
  assert.deepEqual(res.next.world("B"), foot.world("B"));
});

test("moving targets, dependent supports, hidden guides, angle markers and downstream formula users cannot attract a drag", () => {
  const drawing = sheet(mathPresets.mathTriangle.dsl);
  const a = drawing.sample("A");
  for (const key of ["A", "AB", "CA", "AH", "H"]) assert(a.affected.has(key), key);
  assert(!a.affected.has("BC"));
  assert(!drawing.guide.some((t) => t.id === "right" || t.id === "angleB"));
  const wave = sheet(mathEntry("TRI-05")!.dsl);
  const {affected, adjust, from} = wave.sample("A");
  for (const key of ["A", "g", "B", "M", "H", "MH"]) assert(affected.has(key), key);
  assert(!affected.has("f"));
  assert(!wave.guide.some((t) => t.id === "U" || t.id === "V"));
  assert(!adjust(from, v(from.x + 14, from.y - 11)));
  const curve = sheet(mathPresets.mathArea.dsl);
  const {affected: linked} = curve.sample("Q", ["Q"], "변수 slope");
  assert(linked.has("g") && !linked.has("f"));
});

test("Shift respects its angular ray. A second free corner can snap without shearing a multi-selection", () => {
  const b = sheet();
  const p = b.sample("P");
  const fixed = p.move(b.point(-1.84, -1.46), true);
  assert.deepEqual(fixed.next.world("P"), v(-1.8, -1.5));
  const multi = sheet(fixture.replace("---annotations---", "R: FreePoint(-0.8, 2.1)\n---annotations---"));
  const {next, hit} = multi.sample("P", ["P", "R"]).move(multi.point(-0.97, 0.52));
  assert.equal(hit.id, "R");
  assert.deepEqual(next.world("R"), v(0, 0.5));
  assert.deepEqual(next.world("P"), v(-1, 0.5));
});
test("printed axis and frame edges snap. A point travelling on an axis never snaps to a rounded sample of the same axis", () => {
  const axes = sheet(mathPresets.mathAxes.dsl);
  assert.equal(axes.query(axes.point(0.03, 0.04))?.kind, "intersection");
  assert.equal(axes.query(axes.point(1.6, 0.03))?.kind, "axis");
  assert.equal(axes.query(v(3, 52))?.kind, "border");
  const s = sheet(
    readFileSync("test/math/fixtures/two-coefficients.kicedraw", "utf8").replace(
      'f: Function("2*x-1"',
      '@let: b = 1\nf: Function("2*x-(${b})"',
    ),
  );
  const {adjust, from} = s.sample("P");
  for (let dx = 1; dx < 90; dx++) assert(!adjust(from, v(from.x + dx, from.y + 4)));
});
