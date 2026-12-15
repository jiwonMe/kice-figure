import test from "node:test";
import assert from "node:assert/strict";
import {type Edge, circleEdge, closestPoint, crossings, edgePath, polyline} from "../../src/graphics/snap/edges.js";
import {outlineEdges} from "../../src/graphics/snap/outline.js";
import {findSnap, type Boundary} from "../../src/graphics/snap/pick.js";
const p = (x: number, y: number) => ({x, y});
const line = (x: number, y: number, u: number, v: number): Edge => ({a: p(x, y), b: p(u, v)});
const make = (id: string, ...edges: Edge[]): Boundary => ({id, label: id, kind: "line", edges});
const near = (a: Edge["a"] | undefined, b: Edge["a"], eps = 0.00001) => {
  assert(a && Math.hypot(a.x - b.x, a.y - b.y) < eps, JSON.stringify({a, b, eps}));
};
const horizontal = make("h", line(-100, 0, 100, 0)),
  vertical = make("v", line(0, -100, 0, 100));
const ring = make("c", circleEdge(p(0, 0), 50));
const tri = make("tri", ...polyline([p(0, 0), p(60, 80), p(60, 0)], true));

test("finite domains, parallel edges, isolated tangency, concentric circles and rays on opposite sides", () => {
  assert.deepEqual(crossings(line(-1, 0, 1, 0), line(2, -1, 2, 1)), []);
  assert.deepEqual(crossings(line(-1, 0, 1, 0), line(-2, 0, 2, 0)), []);
  assert.deepEqual(crossings(line(1, 0, 0, 0), line(1, 1, 1, -1)), [p(1, 0)]);
  const c = ring.edges[0];
  assert.deepEqual(crossings(c, line(-1, 50, 1, 50)), [p(0, 50)]);
  assert.deepEqual(crossings(c, line(-1, 50.01, 1, 50.01)), []);
  assert.deepEqual(crossings(c, c), []);
  assert.deepEqual(crossings(c, circleEdge(p(0, 100), 50)), [p(0, 50)]);
  assert.deepEqual(crossings(c, circleEdge(p(0, 100.1), 50)), []);
  assert.deepEqual(crossings(c, circleEdge(p(0, 25), 5)), []);
  const both = crossings(c, circleEdge(p(60, 0), 50));
  near(both[0], p(30, 40));
  near(both[1], p(30, -40));
  const half = outlineEdges("M50 0A50 50 0 0 0 -50 0")[0];
  assert.equal(crossings(half, line(0, 0, 0, 80)).length, 0);
  near(crossings(half, line(0, 0, 0, -80))[0], p(0, -50));
  near(closestPoint(half, p(42, 12)), p(50, 0));
});
test("signed projection onto an oblique polygon edge, a curved border, endpoints and separate subpaths", () => {
  near(findSnap([tri], p(34, 37), 1)?.at, p(30, 40));
  near(findSnap([ring], p(-33, -44), 1)?.at, p(-30, -40));
  const gap = make("F", ...outlineEdges("M0 0h30m40 0h30M0 40V70h24Z"));
  assert(!findSnap([gap], p(50, 1), 1));
  assert(!findSnap([gap, make("ax", line(51, -20, 51, 20))], p(52, 1), 1)?.contacts.some((c) => c.target === gap));
  near(findSnap([gap], p(10, 53), 1)?.at, p(420 / 41, 40 + 525 / 41));
  near(findSnap([gap], p(32, -2), 1)?.at, p(30, 0));
  for (const d of ["M0 0Q50 100 100 0", "M0 0C0 100 100 100 100 0", "M0 0A50 30 0 0 0 100 0"]) {
    const target = make("curve", ...outlineEdges(d));
    const h = d.includes("Q") ? 50 : d.includes("C") ? 75 : 30;
    near(findSnap([target], p(50, h + 2), 1)?.at, p(50, h), 0.06);
  }
  const back = outlineEdges(edgePath(circleEdge(p(60, 50), 17)));
  near(findSnap([make("back", ...back)], p(77, 50), 1)?.at, p(77, 50));
});
test("crossings outrank the closest projection including both sides of a circle intersection, without phantom vertices", () => {
  const secondary = make("d", circleEdge(p(60, 0), 50));
  for (const [list, x, y] of [
    [[horizontal, vertical], 0, 0],
    [[vertical, ring], 0, -50],
    [[ring, secondary], 30, 40],
    [[ring, secondary], 30, -40],
  ] as const) {
    const snap = findSnap([...list], p(x + 4, y + 4), 1)!;
    assert.equal(snap.kind, "intersection");
    near(snap.at, p(x, y));
    assert.equal(snap.contacts.length, 2);
  }
  const samples = make("f", ...outlineEdges("M0 0L35 35 40 40 43 43 100 100"));
  assert.equal(findSnap([samples], p(42, 41), 1)?.kind, "line");
  const crossing = make("loop", ...outlineEdges("M0 0L100 100H0L100 0"));
  assert.equal(findSnap([crossing], p(54, 50), 1)?.kind, "intersection");
});
test("zoom-independent catch and release with a wider touch radius", () => {
  for (const z of [0.18, 1, 2, 8]) {
    const hit = findSnap([horizontal], p(10, 5 / z), z);
    near(hit?.at, p(10, 0));
    assert(!findSnap([horizontal], p(10, 6 / z), z));
    assert(findSnap([horizontal], p(10, 6 / z), z, {previous: hit}));
    assert(!findSnap([horizontal], p(10, 8 / z), z, {previous: hit}));
    assert(findSnap([horizontal], p(10, 8 / z), z, {touch: true}));
  }
});
test("intersections of a point's travel with another target are reachable on that exact path", () => {
  const travel = {edges: ring.edges, target: ring};
  const q = findSnap([vertical, ring], p(3, 65), 1, {travel});
  assert.equal(q?.kind, "intersection");
  near(q?.at, p(0, 50));
  assert(!findSnap([ring], p(4, 47), 1, {travel}));
  const parallel = make("p", line(-100, 3, 100, 3));
  assert(!findSnap([parallel], p(3, 2), 1, {travel: {edges: horizontal.edges}}));
  const hit = findSnap([vertical], p(3, 18), 1, {travel: {edges: horizontal.edges}});
  near(hit?.at, p(0, 0));
});

test("the intersection of two other curves a fraction of a pixel off the parent is not a reachable crossing", () => {
  const a = make("a", line(-100, -0.03, 100, 0.07));
  const b = make("b", line(-100, 0.07, 100, -0.03));
  const travel = {edges: horizontal.edges, target: horizontal};
  const targets = [horizontal, a, b];
  near(findSnap(targets, p(0, 0), 1)?.at, p(0, 0.02));
  assert(!findSnap(targets, p(0, 0), 1, {travel}));
  const hit = findSnap(targets, p(39, -1), 1, {travel});
  near(hit?.at, p(40, 0));
  assert.deepEqual(hit?.contacts.map(({target}) => target.id), ["h", "b"]);
});
