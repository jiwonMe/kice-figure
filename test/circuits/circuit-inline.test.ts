import assert from "node:assert/strict";
import test from "node:test";
import {Resvg} from "@resvg/resvg-js";
import {circuit} from "../../src/circuits/circuit.js";
import {componentSpan, inlinePlacements, isTwoTerminal, placementSegment, wirePoints} from "../../src/circuits/circuit-geometry.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {CircuitInline, CircuitMark, CircuitTwoTerminal, CircuitWire} from "../../src/types.js";

const host: CircuitWire = {id: "bus", from: "a", to: "b"};

function network(components: CircuitInline[], wire = host): CircuitMark {
  return {
    type: "circuit",
    nodes: [
      {id: "a", x: 10, y: 20},
      {id: "b", x: 210, y: 20}
    ],
    wires: [wire],
    components
  };
}

test("shared wire ends render continuously without filling open contacts or nearby gaps", async () => {
  const mark: CircuitMark = {
    type: "circuit",
    strokeWidth: 4,
    nodes: [
      {id: "a", x: 4, y: 8},
      {id: "b", x: 18.5, y: 8},
      {id: "c", x: 36, y: 8},
      {id: "d", x: 36, y: 56},
      {id: "e", x: 82, y: 56},
      {id: "f", x: 84, y: 56},
      {id: "g", x: 96, y: 56}
    ],
    wires: [
      {id: "ab", from: "a", to: "b"},
      {id: "bc", from: "b", to: "c"},
      {id: "de", from: "d", to: "e"},
      {id: "fg", from: "f", to: "g"}
    ],
    components: [
      {id: "S", kind: "switch", from: "c", to: "d", length: 24, state: "open"},
      {id: "C", kind: "capacitor", wire: "de", gap: 4, lineWidth: 1, plateLength: 18}
    ]
  };
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 100, height: 70}, marks: [mark]}));
  for (const zoom of [1, 8]) {
    const {width, pixels} = new Resvg(svg, {fitTo: {mode: "zoom", value: zoom}}).render();
    const gray = (x: number, y: number) => pixels[4 * (Math.floor(y * zoom) * width + Math.floor(x * zoom))];
    assert.ok(gray(18.5, 8) < 5, "no gray seam at a fractional coordinate");
    assert.ok(gray(36.5, 7.5) < 5, "outer corner meeting the switch lead");
    assert.ok(gray(35.5, 56.5) < 5, "outer corner meeting the inline capacitor lead");
    assert.ok(gray(36, 32) > 250, "open switch");
    assert.ok(gray(59, 56) > 250, "capacitor plates");
    assert.ok(gray(83, 56) > 250, "narrow gap between independent wires");
  }
});

test("wire components share their standalone symbol, orientation, lead gap and labels", () => {
  const base = {id: "part", wire: host.id, label: {text: "X", dx: 5}, labels: [{text: "Y", dx: 6, dy: 20}]};
  const cases: [CircuitInline, number][] = [
    [{...base, kind: "resistor"}, 42],
    [{...base, kind: "variableResistor", length: 38}, 38],
    [{...base, kind: "inductor"}, 50],
    [{...base, kind: "battery", cells: 3, gap: 8, positive: "to"}, 40],
    [{...base, kind: "capacitor", dimension: {text: "d"}}, 12],
    [{...base, kind: "switch", length: 36, state: "open"}, 36],
    [{...base, kind: "box"}, 62],
    [{...base, kind: "pnJunction", regions: ["n", "p"], length: 45}, 45],
    [{...base, kind: "acSource", radius: 12}, 24],
    [{...base, kind: "ammeter", mode: "ac"}, 32],
    [{...base, kind: "voltmeter", mode: "dc"}, 32],
    [{...base, kind: "galvanometer", radius: 13}, 26]
  ];
  for (const [attached, span] of cases) {
    const m = network([attached]);
    m.nodes[1].y = 110;
    const {wire, ...style} = attached;
    const legacy: CircuitTwoTerminal = {...style, from: host.from, to: host.to};
    assert.equal(componentSpan(attached), span, attached.kind);
    assert.equal(isTwoTerminal(legacy), true);
    assert.equal(isTwoTerminal(attached), false);
    assertFigureSchema({figureVersion: 1, marks: [m]});
    assert.deepEqual(circuit(m), circuit({...m, wires: [], components: [legacy]}), attached.kind);
  }
  assert.equal(isTwoTerminal({kind: "powerSupply", ...host, width: 60, height: 30, offset: -5}), false);
});

test("one conductor stops and resumes at each body in route order, including across bends", async () => {
  const wire = {...host, route: {viaY: 100}, strokeWidth: 2};
  const parts: CircuitInline[] = [
    {id: "S", wire: "bus", kind: "switch", placement: {segment: 2}, length: 30, state: "open"},
    {id: "C", wire: "bus", kind: "capacitor", placement: {at: 0.75}, gap: 20, strokeWidth: 3},
    {id: "R", wire: "bus", kind: "resistor", placement: {at: 0.25}, length: 40}
  ];
  const m = network(parts, wire);
  const copy = structuredClone(m);
  const points = wirePoints(m, wire);
  assert.deepEqual(
    inlinePlacements(points, wire, parts).map(({part, segment, start, end}) => [part.id, segment, start, end]),
    [
      ["R", 1, 30, 70],
      ["C", 1, 140, 160],
      ["S", 2, 25, 55]
    ]
  );
  const drawing = circuit(m);
  const leads = drawing.marks!.slice(0, 4);
  assert.deepEqual(
    leads.map((part) => part.encode?.update?.path),
    [
      {value: "M10,20L10,100L40,100"},
      {value: "M80,100L150,100"},
      {value: "M170,100L210,100L210,75"},
      {value: "M210,45L210,20"}
    ]
  );
  for (const lead of leads) assert.deepEqual(lead.encode?.update?.strokeWidth, {value: 2});
  assert.deepEqual(drawing.marks![4].encode?.update?.strokeWidth, {value: 2 * 1.47});
  assert.deepEqual(drawing, circuit(network([...parts].reverse(), wire)));
  assert.deepEqual(m, copy);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 220, height: 140}, marks: [m]}));
  assert.doesNotMatch(svg, /NaN|Infinity|<image\b/);
  assert.match(svg, /M80,100L150,100/);
});

test("empty wires and touching components leave only visible portions of the conductor", () => {
  const wire = {...host, route: {via: ["bend"]}};
  const m = network([], wire);
  m.nodes.push({id: "bend", x: 30, y: 20});
  const points = wirePoints(m, wire);
  assert.equal(placementSegment(points, wire), 1);
  assert.equal(placementSegment(points, wire, {segment: 0}), 0);
  assert.deepEqual(circuit(m).marks?.[0].encode?.update?.path, {value: "M10,20L30,20L210,20"});
  const packed = network([
    {id: "L", kind: "resistor", wire: "bus", length: 100, placement: {at: 0.25}},
    {id: "R", kind: "resistor", wire: "bus", length: 100, placement: {at: 0.75}}
  ]);
  assert.equal(circuit(packed).marks?.length, 2);
  assert.equal(circuit({...packed, wires: [...packed.wires!, {...host, id: "other"}]}).marks?.length, 3);
});

test("wire parts reject dangling, ambiguous, empty or overlapping placements", () => {
  const part: CircuitInline = {id: "R", wire: "bus", kind: "resistor", length: 50};
  const doc = (components: unknown[]) => ({figureVersion: 1, marks: [{...network([]), components}]});
  for (const extra of [
    {wire: " "},
    {from: "a", to: "b"},
    {from: "a"},
    {to: "b"},
    {route: {viaX: 12}},
    {placement: {at: 1.1}},
    {placement: {segment: -1}},
    {kind: "selector"}
  ]) {
    assert.throws(() => assertFigureSchema(doc([{...part, ...extra}])));
  }
  assert.throws(() => circuit(network([{...part, wire: "missing"}])), /Unknown circuit wire: missing/);
  assert.throws(() => circuit(network([{...part, placement: {segment: 1}}])), /placement segment/);
  const empty = {...host, route: {viaX: 45}};
  assert.throws(() => circuit(network([part], empty)), /placement segment/);
  for (const at of [0.1, 0.9]) {
    assert.throws(() => circuit(network([{...part, placement: {at}}])), /outside placement segment/);
  }
  const battery: CircuitInline = {kind: "battery", id: "B", wire: "bus", cells: 3, gap: 10, placement: {at: 0.74}};
  assert.throws(
    () => compileFigure({figureVersion: 1, marks: [network([battery, part])]}),
    /R and B overlap on wire bus/
  );
});
