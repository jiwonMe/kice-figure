import assert from "node:assert/strict";
import test from "node:test";
import {
  connectWire,
  freeSpan,
  hitWire,
  insertPart,
  slideWireSegment,
  snapPoint,
  wireRange
} from "../../src/circuits/circuit-edit.js";
import {isTwoTerminal, placementSegment, wirePoints} from "../../src/circuits/circuit-geometry.js";
import type {CircuitInline, CircuitMark, CircuitPoint, CircuitRoute} from "../../src/circuits/circuit-types.js";
import {circuit} from "../../src/circuits/circuit.js";

const point = (x: number, y = 0) => ({x, y});
const blank = (): CircuitMark => ({type: "circuit", nodes: [], components: []});
const line = (end = point(200), route?: CircuitRoute): CircuitMark => ({
  ...blank(),
  nodes: [
    {id: "a", ...point(0)},
    {id: "b", ...end}
  ],
  wires: [{id: "w1", from: "a", to: "b", strokeWidth: 2, ...(route && {route})}]
});
const resistor: CircuitInline = {id: "R", kind: "resistor", length: 20, wire: "placeholder"};

const xy = (m: CircuitMark, w: Parameters<typeof wirePoints>[1]) =>
  wirePoints(m, w).map(({x, y}) => point(x, y));

function hit(m: CircuitMark, position: CircuitPoint) {
  const found = hitWire(m, position, 1e-7);
  assert.ok(found);
  return found;
}

function center(m: CircuitMark, id: string) {
  const part = m.components.find((c) => c.id === id);
  assert.ok(part && ("wire" in part || isTwoTerminal(part)));
  const host = "wire" in part ? m.wires!.find((w) => w.id === part.wire)! : part;
  const points = wirePoints(m, host);
  const i = placementSegment(points, host, part.placement);
  const a = points[i],
    b = points[i + 1],
    at = part.placement?.at ?? 0.5;
  return point(a.x + (b.x - a.x) * at, a.y + (b.y - a.y) * at);
}

test("wire tool snaps in local coordinates and reuses endpoints without joining crossings", () => {
  const first = connectWire(blank(), point(0), point(100));
  const second = connectWire(first, point(100), point(100, 100));
  assert.equal(second.nodes.length, 3);
  assert.equal(second.wires![0].to, second.wires![1].from);
  assert.deepEqual(snapPoint(second, point(98, 1), 4), point(100));
  assert.deepEqual(snapPoint(second, point(52, 3), 4), point(52));
  assert.deepEqual(snapPoint(second, point(52, 5), 4), point(52, 5));
  const crossed = connectWire(second, point(50, -50), point(50, 50));
  assert.equal(crossed.nodes.length, 5);
  assert.equal(crossed.wires!.length, 3);
  assert.equal(first.nodes.length, 2);
  assert.equal(first.wires!.length, 1);
});

test("projection and insertion use distances along a diagonal and skip occupied bodies", () => {
  const m = line(point(120, 160));
  const h = hitWire(m, point(62, 78.5), 3)!;
  assert.deepEqual(h, {wire: "w1", segment: 0, at: 0.5, x: 60, y: 80});
  assert.equal(freeSpan(m, h), 200);
  const one = insertPart(m, h, {...resistor, placement: {at: 0.1, segment: 5}});
  assert.equal(hitWire(one, point(60, 80), 4), undefined);
  assert.equal(freeSpan(one, h), 0);
  const h2 = hit(one, point(30, 40));
  assert.equal(freeSpan(one, h2), 80);
  assert.throws(() => insertPart(one, h2, {...resistor, id: "R2", length: 81}), /공간/);
  const both = insertPart(one, h2, {id: "M", wire: "", kind: "ammeter", radius: 40});
  assert.deepEqual(center(both, "R"), point(60, 80));
  assert.deepEqual(center(both, "M"), point(30, 40));
  assert.equal(both.wires!.length, 1);
  assert.equal(m.components.length, 0);
  assert.doesNotThrow(() => circuit(both));
});

test("splitting a populated conductor preserves both centers and wire style", () => {
  const m = line();
  const first = insertPart(m, hit(m, point(40)), resistor);
  const both = insertPart(first, hit(first, point(160)), {kind: "battery", id: "V", cells: 2, gap: 7, wire: ""});
  const before = structuredClone(both);
  const branch = connectWire(both, point(80), point(80, 90));
  assert.deepEqual(both, before);
  const [left, right, tap] = branch.wires!;
  assert.equal(left.id, "w1");
  assert.equal(left.to, right.from);
  assert.equal(tap.from, right.from);
  assert.equal(right.strokeWidth, left.strokeWidth);
  assert.deepEqual(center(branch, "R"), point(40));
  assert.deepEqual(center(branch, "V"), point(160));
  assert.doesNotThrow(() => circuit(branch));
});

test("a branch preserves detour bends, explicit waypoints and default placements", () => {
  for (const via of ["viaX", "viaY"] as const) {
    const at = (u: number, v: number) => (via === "viaY" ? point(u, v) : point(v, u));
    const m = line(at(200, 0), via === "viaY" ? {viaY: 50} : {viaX: 50});
    m.components = [{...resistor, wire: "w1"}];
    const h = hit(m, at(35, 50));
    assert.equal(h.segment, 1);
    assert.equal(freeSpan(m, h), 70);
    const edited = connectWire(m, h, at(35, 100));
    assert.deepEqual(center(edited, "R"), at(100, 50));
    const paths = edited.wires!.slice(0, 2).map((w) => wirePoints(edited, w).map(({x, y}) => point(x, y)));
    assert.deepEqual(paths, [
      [at(0, 0), at(0, 50), at(35, 50)],
      [at(35, 50), at(200, 50), at(200, 0)]
    ]);
    assert.doesNotThrow(() => circuit(edited));
  }
  const routed = line(point(200), {via: ["p", "q"]});
  routed.nodes.push({id: "p", ...point(0, 100)}, {id: "q", ...point(200, 100)});
  routed.components.push({...resistor, wire: "w1"});
  const branch = connectWire(routed, point(0, 100), point(-50, 100));
  assert.equal(branch.wires![0].to, "p");
  assert.deepEqual(branch.wires![1].route, {via: ["q"]});
  assert.equal(branch.wires![2].from, "p");
  assert.equal(branch.nodes.length, 5);
  assert.deepEqual(center(branch, "R"), point(100, 100));
});

test("legacy leads acquire a shared wire on insertion while retaining device IDs and orientation", () => {
  const m = line();
  delete m.wires;
  m.components.push(
    {id: "V", kind: "battery", from: "b", to: "a", positive: "to", label: "E", strokeWidth: 2, route: {viaY: 40}},
    {id: "aux", kind: "powerSupply", from: "a", to: "b", width: 100, height: 60, offset: 80}
  );
  assert.equal(hitWire(m, point(70), 1), undefined);
  const h = hit(m, point(150, 40));
  assert.equal(h.wire, "V");
  const result = insertPart(m, h, {...resistor, id: "w1"});
  const host = result.wires![0];
  assert.notEqual(host.id, "w1");
  assert.deepEqual(host, {id: host.id, from: "b", to: "a", route: {viaY: 40}, strokeWidth: 2});
  assert.deepEqual(result.components[0], {
    id: "V",
    kind: "battery",
    positive: "to",
    label: "E",
    strokeWidth: 2,
    wire: host.id
  });
  assert.equal(result.components[1], m.components[1]);
  assert.deepEqual(center(result, "V"), point(100, 40));
  assert.deepEqual(center(result, "w1"), point(150, 40));
  assert.doesNotThrow(() => circuit(result));
  const branch = connectWire(m, point(150, 40), point(150, 90));
  assert.equal(branch.wires!.length, 2);
  assert.ok(isTwoTerminal(branch.components[0]));
  assert.deepEqual(center(branch, "V"), point(100, 40));
  assert.equal(m.wires, undefined);
  assert.doesNotThrow(() => circuit(branch));
});

test("wire edits reject duplicate runs, zero lengths, stale hits and invalid connections atomically", () => {
  const m = line();
  const before = structuredClone(m);
  const h = hit(m, point(40));
  assert.throws(() => insertPart(m, h, {...resistor, id: "a"}), /ID/);
  for (const invalid of [
    {...h, at: -1},
    {...h, segment: 1},
    {...h, x: 41},
    {...h, wire: "missing"}
  ]) {
    assert.equal(freeSpan(m, invalid), 0);
    assert.throws(() => insertPart(m, invalid, resistor), /공간/);
  }
  assert.throws(() => connectWire(m, point(1), point(1)), /두 지점/);
  assert.throws(() => connectWire(m, point(200), point(0)), /겹치/);
  assert.throws(() => connectWire(m, point(140), point(210)), /겹치/);
  assert.deepEqual(m, before);
  const occupied = insertPart(m, h, resistor);
  assert.throws(() => connectWire(occupied, point(40, 90), point(40)), /본체/);
  assert.equal(occupied.nodes.length, 2);
});

test("both ends of a branch can split different segments of the same detour", () => {
  const m = line(point(200), {viaY: 90});
  m.components.push({...resistor, wire: "w1"});
  const branched = connectWire(m, point(0, 20), point(200, 20));
  const [left, centerWire, right, tap] = branched.wires!;
  assert.equal(tap.from, left.to);
  assert.equal(tap.from, centerWire.from);
  assert.equal(tap.to, centerWire.to);
  assert.equal(tap.to, right.from);
  assert.deepEqual(center(branched, "R"), point(100, 90));
  assert.doesNotThrow(() => circuit(branched));
});

test("coincident bends keep leg numbers and zero-length legs are never targets", () => {
  const m = line(point(200, 100), {viaX: 0});
  assert.equal(hit(m, point(0, 40)).segment, 1);
  const inserted = insertPart(m, hit(m, point(0, 40)), resistor);
  const branch = connectWire(inserted, point(0, 100), point(-50, 100));
  assert.deepEqual(center(branch, "R"), point(0, 40));
  assert.equal(branch.wires!.length, 3);
  assert.doesNotThrow(() => circuit(branch));
});

test("dragging a whole leg slides the line and keeps every junction attached", () => {
  // A rail a-b-c with a resistor on it and a branch hanging from b.
  const m: CircuitMark = {
    ...blank(),
    nodes: [
      {id: "a", ...point(0)},
      {id: "b", ...point(100)},
      {id: "c", ...point(200)},
      {id: "d", ...point(100, 80)}
    ],
    wires: [
      {id: "w1", from: "a", to: "b"},
      {id: "w2", from: "b", to: "c"},
      {id: "w3", from: "b", to: "d"}
    ],
    components: [{id: "R", kind: "resistor", length: 20, wire: "w2", placement: {segment: 0, at: 0.5}}]
  };
  const range = wireRange(m, hit(m, point(30)));
  assert.deepEqual(range, {wire: "w1", segment: 0, start: 0, end: 1});
  const moved = slideWireSegment(m, range!, 0, 12);
  // Pulling sideways does not slide along the wire.
  assert.equal(slideWireSegment(m, range!, 40, 0), m);
  assert.deepEqual(
    moved.nodes.map((n) => [n.id, n.x, n.y]),
    [
      ["a", 0, 12],
      ["b", 100, 12],
      ["c", 200, 12],
      ["d", 100, 80]
    ]
  );
  assert.equal(moved.wires!.length, 3);
  // The branch keeps both terminals, so it stretches instead of breaking.
  assert.deepEqual(xy(moved, moved.wires![2]), [point(100, 12), point(100, 80)]);
  assert.deepEqual(center(moved, "R"), point(150, 12));
  assert.deepEqual(m.nodes[0], {id: "a", ...point(0)});
  assert.doesNotThrow(() => circuit(moved));
});

test("a detour leg moves by its route parameter and keeps the legs attached", () => {
  const m = line(point(200), {viaY: 90});
  const range = wireRange(m, hit(m, point(30, 90)));
  assert.deepEqual(range, {wire: "w1", segment: 1, start: 0, end: 1});
  const moved = slideWireSegment(m, range!, 0, 15);
  assert.deepEqual(moved.wires![0].route, {viaY: 105});
  assert.deepEqual(xy(moved, moved.wires![0]), [
    point(0),
    point(0, 105),
    point(200, 105),
    point(200)
  ]);
  assert.deepEqual(moved.nodes, m.nodes);
  assert.doesNotThrow(() => circuit(moved));
});

test("a shortened span slides alone and both ends stay on the original wire", () => {
  const m = line();
  const moved = slideWireSegment(m, {wire: "w1", segment: 0, start: 0.25, end: 0.75}, 0, 20);
  const [left, jog, right] = moved.wires!;
  assert.deepEqual(xy(moved, left), [point(0), point(50)]);
  assert.deepEqual(xy(moved, right), [point(150), point(200)]);
  assert.deepEqual(xy(moved, jog), [point(50), point(50, 20), point(150, 20), point(150)]);
  assert.equal(jog.route && "via" in jog.route ? jog.route.via.length : 0, 2);
  // Shared nodes keep the pieces connected.
  assert.equal(left.to, jog.from);
  assert.equal(jog.to, right.from);
  assert.equal(left.from, "a");
  assert.equal(right.to, "b");
  assert.equal(moved.nodes.length, 6);
  assert.equal(m.wires!.length, 1);
  assert.doesNotThrow(() => circuit(moved));
});

test("a device keeps its place when the part of the lead beside it slides", () => {
  const m = line();
  const inserted = insertPart(m, hit(m, point(100)), {...resistor, length: 20});
  const range = wireRange(inserted, hit(inserted, point(20)));
  assert.deepEqual(range, {wire: "w1", segment: 0, start: 0, end: 0.45});
  const moved = slideWireSegment(inserted, range!, 0, 10);
  assert.deepEqual(center(moved, "R"), point(100));
  // The cut piece starts at the device lead, so nothing is left dangling.
  const jog = moved.wires!.find((w) => w.route && "via" in w.route)!;
  assert.deepEqual(xy(moved, jog), [point(0), point(0, 10), point(90, 10), point(90)]);
  assert.doesNotThrow(() => circuit(moved));
});

test("a vertical leg slides horizontally and only its own line follows", () => {
  const m: CircuitMark = {
    ...blank(),
    nodes: [
      {id: "a", ...point(0, 0)},
      {id: "b", ...point(0, 100)},
      {id: "c", ...point(120, 0)},
      {id: "d", ...point(120, 100)}
    ],
    wires: [
      {id: "left", from: "a", to: "b"},
      {id: "top", from: "a", to: "c"},
      {id: "bottom", from: "b", to: "d"},
      {id: "right", from: "c", to: "d"}
    ]
  };
  const moved = slideWireSegment(m, wireRange(m, hit(m, point(0, 50)))!, -14, 0);
  assert.deepEqual(
    moved.nodes.map((n) => [n.id, n.x]),
    [
      ["a", -14],
      ["b", -14],
      ["c", 120],
      ["d", 120]
    ]
  );
  assert.deepEqual(xy(moved, moved.wires![1]), [point(-14, 0), point(120, 0)]);
  assert.doesNotThrow(() => circuit(moved));
});

test("a line dropped on another line snaps to it and becomes one wire", () => {
  const m: CircuitMark = {
    ...blank(),
    nodes: [
      {id: "a", ...point(0, 0)},
      {id: "b", ...point(100, 0)},
      {id: "c", ...point(0, 40)},
      {id: "d", ...point(100, 40)},
      {id: "e", ...point(100, 90)}
    ],
    wires: [
      {id: "top", from: "a", to: "b"},
      {id: "bottom", from: "c", to: "d"},
      {id: "leg", from: "d", to: "e"}
    ]
  };
  const range = wireRange(m, hit(m, point(50)))!;
  // 38.4 is inside the 2px snap distance of y=40.
  const merged = slideWireSegment(m, range, 0, 38.4, {line: true, snap: 2});
  assert.deepEqual(
    merged.nodes.map((n) => [n.id, n.x, n.y]),
    [
      ["c", 0, 40],
      ["d", 100, 40],
      ["e", 100, 90]
    ]
  );
  assert.equal(merged.wires!.length, 2);
  assert.deepEqual(xy(merged, merged.wires![0]), [point(0, 40), point(100, 40)]);
  // The branch that hung from the merged node is still attached.
  assert.equal(merged.wires![1].from, "d");
  assert.deepEqual(m.wires!.length, 3, "the source figure is untouched");
  assert.doesNotThrow(() => circuit(merged));
});

test("a line resting on a crossing wire taps it instead of crossing loose", () => {
  const m: CircuitMark = {
    ...blank(),
    nodes: [
      {id: "a", ...point(20, 20)},
      {id: "b", ...point(60, 20)},
      {id: "c", ...point(0, 60)},
      {id: "d", ...point(200, 60)}
    ],
    wires: [
      {id: "short", from: "a", to: "b"},
      {id: "long", from: "c", to: "d"}
    ]
  };
  const moved = slideWireSegment(m, wireRange(m, hit(m, point(40, 20)))!, 0, 40, {line: true, snap: 2});
  assert.deepEqual(
    moved.wires!.map((w) => [w.from, w.to]),
    [
      ["a", "b"],
      ["c", "a"],
      ["b", "d"]
    ]
  );
  assert.doesNotThrow(() => circuit(moved));
});

test("merging keeps one copy of a repeated device but never loses a different one", () => {
  const rails = (second: CircuitInline): CircuitMark => ({
    ...blank(),
    nodes: [
      {id: "a", ...point(0, 0)},
      {id: "b", ...point(200, 0)},
      {id: "c", ...point(0, 40)},
      {id: "d", ...point(200, 40)}
    ],
    wires: [
      {id: "top", from: "a", to: "b"},
      {id: "bottom", from: "c", to: "d"}
    ],
    components: [
      {id: "R1", kind: "resistor", wire: "top", length: 40, placement: {segment: 0, at: 0.5}},
      {...second, id: "R2", wire: "bottom", placement: {segment: 0, at: 0.5}}
    ]
  });
  const same = rails({id: "R2", kind: "resistor", wire: "", length: 40});
  const repeated = slideWireSegment(same, wireRange(same, hit(same, point(20)))!, 0, 40, {line: true, snap: 2});
  assert.equal(repeated.wires!.length, 1);
  assert.deepEqual(repeated.components.map((c) => c.id), ["R1"]);
  // Overlapping symbols cannot share one wire, so both lines stay.
  const distinct = rails({id: "R2", kind: "capacitor", wire: "", gap: 12});
  const kept = slideWireSegment(distinct, wireRange(distinct, hit(distinct, point(20)))!, 0, 40, {line: true, snap: 2});
  assert.equal(kept.wires!.length, 2);
  assert.deepEqual(kept.components.map((c) => c.id), ["R1", "R2"]);
  assert.doesNotThrow(() => circuit(kept));
});
