import assert from "node:assert/strict";
import test from "node:test";
import {connectWire, hitWire, rangePoints, removeWireRange, wireRange, type WireRange} from "../../src/circuits/circuit-edit.js";
import {wirePoints} from "../../src/circuits/circuit-geometry.js";
import type {CircuitMark, CircuitRoute} from "../../src/circuits/circuit-types.js";
import {circuit} from "../../src/circuits/circuit.js";
import {compileFigure} from "../../src/index.js";

const p = (x: number, y = 0) => ({x, y});
const line = (end = p(256), route?: CircuitRoute): CircuitMark => ({
  type: "circuit",
  nodes: [
    {id: "a", ...p(0)},
    {id: "b", ...end}
  ],
  wires: [{id: "w", from: "a", to: "b", strokeWidth: 3, ...(route && {route})}],
  components: []
});
const paths = (m: CircuitMark) => m.wires?.map((w) => wirePoints(m, w).map(({x, y}) => p(x, y))) ?? [];
const labels = (m: CircuitMark) => circuit(m).marks?.filter((part) => part.type === "text");

function select(m: CircuitMark, x: number, y = 0) {
  const hit = hitWire(m, p(x, y), 1e-7);
  assert.ok(hit);
  const range = wireRange(m, hit);
  assert.ok(range);
  return range;
}

function cut(m: CircuitMark, range: WireRange) {
  const before = structuredClone(m);
  const result = removeWireRange(m, range);
  assert.deepEqual(m, before);
  // Compilation also validates the figure schema.
  compileFigure({figureVersion: 1, marks: [result]});
  return result;
}

test("deleting an interior diagonal interval leaves two disconnected tails in the original style", () => {
  const m = line(p(120, 160));
  const full = select(m, 60, 80);
  assert.deepEqual(full, {wire: "w", segment: 0, start: 0, end: 1});
  const range = {...full, start: 0.25, end: 0.75};
  assert.deepEqual(rangePoints(m, range), [p(30, 40), p(90, 120)]);
  const result = cut(m, range);
  assert.deepEqual(paths(result), [
    [p(0), p(30, 40)],
    [p(90, 120), p(120, 160)]
  ]);
  assert.ok(result.wires!.every((w) => w.strokeWidth === 3));
  assert.equal(hitWire(result, p(60, 80), 1), undefined);
  assert.deepEqual(paths(cut(m, full)), []);
});

test("a selected leg stops at bends and preserves the adjoining runs for routed wires", () => {
  for (const route of [{viaY: 64}, {via: ["u", "v"]}]) {
    const m = line(p(256), route);
    if (route.via) m.nodes.push({id: "u", ...p(0, 64)}, {id: "v", ...p(256, 64)});
    m.components = [{id: "R", kind: "resistor", wire: "w", placement: {segment: 2}, label: "R"}];
    const leg = select(m, 100, 64);
    assert.deepEqual(leg, {wire: "w", segment: 1, start: 0, end: 1});
    const result = cut(m, leg);
    assert.deepEqual(labels(result), labels(m));
    assert.deepEqual(paths(result), [
      [p(0), p(0, 64)],
      [p(256, 64), p(256)]
    ]);
    assert.deepEqual(paths(cut(m, {...leg, start: 0.25, end: 0.75})), [
      [p(0), p(0, 64), p(64, 64)],
      [p(192, 64), p(256, 64), p(256)]
    ]);
  }
});

test("selection ends at a junction but crosses an unrelated unconnected wire", () => {
  const branch = connectWire(line(), p(128), p(128, 100));
  const m = connectWire(branch, p(64, -50), p(64, 50));
  const left = select(m, 32);
  assert.deepEqual(rangePoints(m, left), [p(0), p(128)]);
  const result = cut(m, left);
  assert.deepEqual(
    result.wires,
    m.wires!.filter((w) => w.id !== left.wire)
  );
  assert.equal(hitWire(result, p(32), 1), undefined);
  assert.ok(hitWire(result, p(64, 20), 1));
});

test("deleting the visible interval between inline parts keeps both bodies and labels in place", () => {
  const m = line();
  m.components = [
    {id: "R", wire: "w", kind: "resistor", length: 32, label: "R", placement: {at: 48 / 256}},
    {id: "C", wire: "w", kind: "capacitor", gap: 32, label: {text: "C", dx: 6}, placement: {at: 208 / 256}}
  ];
  const range = select(m, 120);
  assert.deepEqual(rangePoints(m, range), [p(64), p(192)]);
  const result = cut(m, range);
  assert.deepEqual(labels(result), labels(m));
  assert.deepEqual(
    result.components.map((c) => c.id),
    ["R", "C"]
  );
  assert.deepEqual(paths(result), [
    [p(0), p(64)],
    [p(192), p(256)]
  ]);
  assert.equal(hitWire(result, p(120), 1), undefined);
});

test("shortening a standalone device lead preserves the battery position and polarity", () => {
  const m = line();
  delete m.wires;
  m.components = [{kind: "battery", id: "V", from: "b", to: "a", gap: 32, positive: "to", label: "E"}];
  const lead = select(m, 200);
  assert.deepEqual(rangePoints(m, lead), [p(256), p(144)]);
  const result = cut(m, lead);
  assert.deepEqual(labels(result), labels(m));
  const battery = result.components[0];
  assert.ok(battery.kind === "battery" && battery.id === "V" && battery.positive === "to");
  assert.ok("to" in battery && battery.to === "a");
  assert.equal(hitWire(result, p(200), 1), undefined);
  assert.ok(hitWire(result, p(64), 1));
});

test("invalid segments, intervals and cuts across a body are rejected atomically", () => {
  const m = line();
  m.components = [{id: "R", wire: "w", kind: "resistor", length: 32}];
  const before = structuredClone(m);
  const range = select(m, 16);
  const hit = hitWire(m, p(16), 1)!;
  assert.equal(wireRange(m, {...hit, x: 17}), undefined);
  assert.equal(wireRange(m, {...hit, x: 128, at: 0.5}), undefined);
  assert.throws(() => removeWireRange(line(p(256), {viaY: 0}), range));
  for (const invalid of [
    {wire: "missing"},
    {segment: 1},
    {segment: 0.5},
    {start: -0.1},
    {end: 1.1},
    {start: NaN},
    {end: 0},
    {start: 0.3, end: 0.2},
    {end: 0.5},
    {end: 0.9}
  ]) {
    assert.throws(() => rangePoints(m, {...range, ...invalid}));
    assert.throws(() => removeWireRange(m, {...range, ...invalid}));
  }
  assert.deepEqual(m, before);
});
