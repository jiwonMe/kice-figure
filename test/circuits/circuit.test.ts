import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {circuitReferences} from "../../scripts/circuit-references.js";
import {circuit} from "../../src/circuits/circuit.js";
import {circuitSheets, inlineRange, removeCircuitWire} from "../../src/circuits/circuit-sheet.js";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import type {CircuitInline, CircuitMark, CircuitTwoTerminal, FigureSpec} from "../../src/types.js";

const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
function reference(id: string): FigureSpec {
  return JSON.parse(readFileSync(join(root, "examples", "reference", id + ".figure.json"), "utf8"));
}
function network(doc: FigureSpec) {
  const mark = doc.marks?.find((m) => m.type === "circuit");
  assert.ok(mark && mark.type === "circuit");
  return mark;
}

test("every circuit exam is an editable circuit at the original PNG dimensions", async () => {
  const inventory = circuitReferences(root);
  assert.ok(inventory.length >= 106);
  const floors = JSON.parse(readFileSync(join(root, "examples", "reference", "circuit-baselines.json"), "utf8"));
  assert.deepEqual(Object.keys(floors).sort(), inventory.map((item) => item.id).sort());
  for (const {id, reference: path} of inventory) {
    assert.ok(Number.isFinite(floors[id]) && floors[id] > 0 && floors[id] <= 1, id);
    const bytes = readFileSync(join(root, path)),
      doc = reference(id);
    const width = bytes.readUInt32BE(16),
      height = bytes.readUInt32BE(20);
    assert.deepEqual(doc.page, {width, height}, id);
    const mark = network(doc);
    assert.ok(mark.nodes.length && mark.components.length, id);
    assert.ok(
      doc.marks?.every((m) => m.type === "circuit" || m.type === "table"),
      id
    );
    const compiled = compileFigure(doc);
    const svg = await renderSVG(compiled);
    assert.match(svg, new RegExp('viewBox="0 0 ' + width + " " + height + '"'), id);
    assert.doesNotMatch(svg, /<image\b|data:image|\b(?:NaN|Infinity)\b/, id);
  }
});

function basic(part?: CircuitTwoTerminal): CircuitMark {
  return {
    type: "circuit",
    nodes: [
      {id: "a", x: 10, y: 10},
      {id: "b", x: 110, y: 10}
    ],
    components: [part ?? {kind: "resistor", id: "R", from: "a", to: "b"}]
  };
}

test("connections use IDs, keep crossing wires separate and reject broken references", () => {
  const m = basic();
  m.nodes.push({id: "c", x: 10, y: 10}, {id: "d", x: 60, y: 60});
  m.wires = [{id: "W", from: "c", to: "d", route: {mode: "horizontalFirst"}}];
  assert.equal(circuit(m).marks?.filter((part) => part.type === "symbol").length, 0);
  assert.throws(() => circuit({...m, nodes: [...m.nodes, m.nodes[0]]}), /Duplicate circuit id/);
  assert.throws(() => circuit({...m, wires: [{id: "R", from: "a", to: "b"}]}), /Duplicate circuit id/);
  assert.throws(() => circuit({...m, wires: [{id: "W", from: "a", to: "z"}]}), /Unknown circuit node: z/);
  assert.throws(
    () => circuit({...m, wires: [{id: "W", from: "a", to: "b", route: {via: ["z"]}}]}),
    /Unknown circuit node/
  );
  assert.throws(
    () =>
      circuit({...m, components: [{kind: "selector", id: "s", ports: {common: "a", a: "b", b: "c"}, selected: "c"}]}),
    /missing contact/
  );
  assert.throws(
    () => circuit(basic({kind: "resistor", id: "R", from: "a", to: "b", placement: {segment: 2}})),
    /placement segment/
  );
  for (const option of [
    {route: {viaX: 5, viaY: 5}},
    {turns: 1.5},
    {placement: {at: 1.2}},
    {path: "M0 0L5 5"},
    {kind: "custom"}
  ]) {
    assert.throws(() =>
      assertFigureSchema({figureVersion: 1, marks: [{...m, components: [{...m.components[0], ...option}]}]})
    );
  }
});

test("routing places a capacitor, dielectric, dimensions and labels relative to its terminals", () => {
  const spec = basic({
    kind: "capacitor",
    id: "C",
    from: "a",
    to: "b",
    route: {viaY: 70},
    gap: 20,
    plateLength: 30,
    placement: {at: 0.25},
    dimension: {text: "d", inset: 1},
    dielectric: {fill: "#ccc", coverage: 0.5},
    label: {text: "A", dx: 5, dy: -20},
    labels: [{text: "C", dx: 20, dy: 12}]
  });
  const drawing = (m: CircuitMark) => circuit(m).marks?.map((part) => part.encode?.update);
  const before = drawing(spec)!;
  assert.deepEqual(before[0]?.path, {value: "M10,10L10,70L25,70"});
  assert.deepEqual(before[2]?.path, {value: "M25,70L45,70L45,85L25,85Z"});
  assert.deepEqual(before.at(-1)?.x, {value: 40});
  spec.nodes[1].x += 40;
  const moved = drawing(spec)!;
  assert.deepEqual(moved[2]?.path, {value: "M35,70L55,70L55,85L35,85Z"});
  assert.deepEqual(moved.at(-1)?.x, {value: 50});
  assert.deepEqual(moved.at(-2)?.x, {value: 65});
  assert.deepEqual(moved.at(-3)?.x, {value: 45});
});

test("2027 CSAT physics II 10 changes which resistor pairs share the two capacitor branches", () => {
  for (const [part, pairs] of [
    ["01", ["R1", "R2"]],
    ["02", ["R2", "R3"]]
  ] as const) {
    const m = network(reference("2027-CSAT-physics2-Q10-F" + part));
    const ends = (id: string) => {
      const c = m.components.find((c) => c.id === id);
      assert.ok(c && "from" in c);
      return [c.from, c.to];
    };
    assert.deepEqual(ends("A"), ends(pairs[0]));
    assert.deepEqual(ends("B"), ends(pairs[1]));
  }
});

test("open resistor ends, concealed terminals and lamp leads preserve exam information", () => {
  const tubes = network(reference("2026-CSAT-physics2-Q14-F01"));
  for (const id of ["YR", "ZL"]) assert.ok(!tubes.wires?.some((w) => w.from === id || w.to === id));
  const hidden = network(reference("2025-JUN-physics2-Q13-F01"));
  assert.ok(!hidden.annotations?.some((a) => "text" in a && a.text === "Y"));
  const lamp = network(reference("2023-SEP-chem2-Q05-F01")).components.find((c) => c.kind === "indicatorLamp");
  assert.ok(lamp && lamp.kind === "indicatorLamp");
  const first = circuit({...basic(), components: [{...lamp, from: "a", to: "b"}]}).marks?.[0];
  assert.equal(first?.type, "path");
  assert.match(JSON.stringify(first?.encode?.update?.fill), /"gradient":"radial"/);
});

test("circuit spreadsheets preserve placement and ports and reject invalid blocks atomically", () => {
  const m = basic({kind: "resistor", id: "r1", from: "a", to: "b", label: {text: "R", dx: 5}});
  m.nodes.push({id: "c", x: 100, y: 55});
  m.components.push({kind: "selector", id: "s1", ports: {common: "a", a: "b", b: "c"}, selected: null});
  const sheets = circuitSheets(m, ["marks", 0]);
  assert.deepEqual(sheets.소자.write({row: 0, col: 3}, [["c", "2R"]]), [
    [["marks", 0, "components", 0, "to"], "c"],
    [["marks", 0, "components", 0, "label", "text"], "2R"]
  ]);
  assert.deepEqual(sheets.단자.write({row: 0, col: 2}, [["b"], ["a"]]), [
    [["marks", 0, "components", 1, "ports", "common"], "b"],
    [["marks", 0, "components", 1, "ports", "a"], "a"]
  ]);
  assert.throws(
    () =>
      sheets.접속점.write({row: 0, col: 1}, [
        ["5", "5"],
        ["1", "NaN"]
      ]),
    /C2/
  );
  assert.throws(() => sheets.소자.write({row: 0, col: 2}, [["c", "missing"]]), /D1/);
  assert.equal(m.nodes[0].x, 10);
});

test("inline parts keep their host terminals read-only and validate pasted positions together", () => {
  const left: CircuitInline = {
    kind: "resistor", id: "R", wire: "u", length: 20, placement: {at: 0.25}, label: {text: "R", dx: 7}
  };
  const right: CircuitInline = {kind: "capacitor", id: "C", wire: "u", gap: 10, placement: {at: 0.75}};
  const m = basic();
  m.wires = [
    {id: "u", from: "a", to: "b", route: {viaY: 60}},
    {id: "v", from: "b", to: "a"}
  ];
  m.components = [
    {kind: "selector", id: "s", ports: {common: "a", a: "b", b: "c"}, selected: null},
    left,
    right,
    ...m.components.map((part) => ({...part, id: "legacy"}))
  ];
  m.nodes.push({id: "c", x: 20, y: 30});
  const initial = structuredClone(m);
  const sheet = circuitSheets(m, ["marks", 0]).소자;
  assert.deepEqual(sheet.rows[0].map((cell) => cell?.value), ["R", "resistor", "a", "b", "R", "u", 1, 0.25]);
  assert.equal(sheet.rows[2].length, sheet.headers.length);
  assert.deepEqual(sheet.write({row: 0, col: 4}, [["2R"], ["C"]]), [
    [["marks", 0, "components", 1, "label", "text"], "2R"],
    [["marks", 0, "components", 2, "label"], "C"]
  ]);
  assert.deepEqual(sheet.write({row: 0, col: 7}, [["0.75"], ["0.25"]]), [
    [["marks", 0, "components", 1, "placement", "at"], 0.75],
    [["marks", 0, "components", 2, "placement", "at"], 0.25]
  ]);
  assert.deepEqual(sheet.write({row: 0, col: 5}, [["v", "0", "0.6"]]), [
    [["marks", 0, "components", 1, "wire"], "v"],
    [["marks", 0, "components", 1, "placement", "segment"], 0],
    [["marks", 0, "components", 1, "placement", "at"], 0.6]
  ]);
  assert.throws(() => sheet.write({row: 0, col: 2}, [["c"]]), /C1/);
  assert.throws(() => sheet.write({row: 0, col: 5}, [["missing"]]), /F1/);
  assert.throws(() => sheet.write({row: 0, col: 6}, [["0.5"]]), /G1/);
  assert.throws(() => sheet.write({row: 0, col: 7}, [["0.75"], ["1.1"]]), /H2/);
  assert.throws(() => sheet.write({row: 0, col: 7}, [["0.7"]]), /겹칩니다/);
  assert.throws(() => sheet.write({row: 0, col: 7}, [["0.01"]]), /벗어나/);
  assert.deepEqual(inlineRange(m, left), {segment: 1, min: 0.1, max: 0.6, maxSpan: 50});
  assert.deepEqual(inlineRange(m, right), {segment: 1, min: 0.4, max: 0.95, maxSpan: 50});
  assert.deepEqual(m, initial);
});

test("wire deletion keeps shared terminals and bends, and never discards attached parts", () => {
  const m = basic();
  m.wires = [{id: "u", from: "a", to: "b"}];
  m.components = [{id: "R", wire: "u", kind: "resistor"}];
  assert.throws(() => removeCircuitWire(m, [], "u"), /소자/);
  m.components = [];
  assert.deepEqual(removeCircuitWire(m, ["marks", 0], "u"), [
    [["marks", 0, "wires"], []],
    [["marks", 0, "nodes"], []]
  ]);
  m.nodes.push({id: "x", x: 30, y: 30}, {id: "y", x: 30, y: 100});
  m.wires.push({id: "v", from: "x", to: "y", route: {via: ["a"]}});
  assert.deepEqual(removeCircuitWire(m, [], "u"), [
    [["wires"], [m.wires[1]]],
    [["nodes"], [m.nodes[0], m.nodes[2], m.nodes[3]]]
  ]);
  m.components.push({kind: "selector", id: "s", ports: {common: "b", a: "x", b: "y"}, selected: null});
  assert.deepEqual(removeCircuitWire(m, [], "u"), [[["wires"], [m.wires[1]]]]);
  assert.equal(m.wires.length, 2);
  const blank: CircuitMark = {type: "circuit", nodes: [], components: []};
  for (const sheet of Object.values(circuitSheets(blank, []))) assert.deepEqual(sheet.rows, []);
  assert.deepEqual(removeCircuitWire(blank, [], "missing"), []);
});
