import {test} from "node:test";
import assert from "node:assert/strict";
import {apparatusLayout} from "../../src/apparatus/apparatus-geometry.js";
import {detach, isLinked, retune} from "../../src/authoring/custom/object.js";
import {compileFigureAsync, renderSVG} from "../../src/index.js";
import {assertFigureSchema} from "../../src/validate.js";
import {canUngroup, editLayers} from "../../src/workspace/layer-selection.js";
import {placeInFrame} from "../../src/workspace/layer-resize.js";
import {assemble, laboratoryPanel} from "../../src/integrated/assembly.js";
import {definition, experimentIds, initialLab, type LabState} from "../../src/integrated/catalog.js";
import {
  isLaboratory, isRoadLab, laboratoryObject, laboratoryState, playbackFrames, roadObject, roadSettings, updateLaboratory, updateRoad,
} from "../../src/integrated/linked.js";
import {simulate} from "../../src/integrated/model.js";
import {makePart, partFor, partIds, partKey, parts} from "../../src/integrated/parts.js";
import {graphs, observations} from "../../src/integrated/results.js";
import {initialRoad, roadOutputs, type RoadLayout} from "../../src/integrated/road.js";
import {makeLab} from "../../src/physics/suspension/types.js";
import {experiment} from "../../src/physics/suspension/model.js";

const page = {width: 660, height: 353};
const center = {x: 330, y: 176.5};

test("every lab serializes its objects and can release them without retaining the lab controller", async () => {
  for (const id of experimentIds) {
    const initial = initialLab(id), {comparison, controls, axis} = definition(id);
    const state: LabState = {...initial, baseline: {...initial.settings, ...comparison}};
    const group = laboratoryObject(state, center, page);
    assert(isLaboratory(group) && canUngroup(group), id);
    const doc = assertFigureSchema(JSON.parse(JSON.stringify({figureVersion: 1, page, marks: [group]})));
    const mark = doc.marks![0];
    assert(isLaboratory(mark));
    assert.deepEqual(laboratoryState(mark), state);
    assert.deepEqual(mark.marks.slice(-3).map(m => m.type), ["signalPlot", "signalPlot", "table"], id);
    for (const m of mark.marks.slice(-3, -1)) {
      assert(m.type === "signalPlot");
      assert.deepEqual(m.series.map(t => t.id), ["reference", "current"]);
      assert(m.xAxis.ticks!.some(t => t.at === state.position && t.reading?.series === "current"));
    }
    const panel = assemble(state, simulate(id, state.settings));
    for (const t of panel.targets) {
      assert(t.key === "position" || controls.some(c => c.key === t.key), id + " " + t.key);
      assert(t.span && t.w > 0 && t.h > 0, id);
    }
    assert.equal(new Set(panel.marks.map(m => m.name)).size, panel.marks.length, id);
    const next = updateLaboratory(mark, {...state, position: axis.to});
    assert.equal(laboratoryState(next).position, axis.to);
    const free = editLayers(doc, ["0"], new Set(), "ungroup")!;
    assert.deepEqual(free.doc.marks!.map(m => m.type), mark.marks.map(m => m.type));
    assert(!free.doc.marks!.some(isLaboratory));
    assert.deepEqual(detach(mark).marks, mark.marks);
    const compiled = await compileFigureAsync(doc);
    assert(!JSON.stringify(compiled).includes("$state"));
    const svg = await renderSVG(compiled);
    assert(!/<image |\b(?:NaN|Infinity)\b/.test(svg), id);
  }
});

test("standalone equipment uses the same constructors and editable paths as the experiments", () => {
  for (const id of partIds) {
    const part = makePart(id, 180, 140, 0.68);
    assert.equal(partFor(partKey(id)), id);
    assert(parts[id].name.length);
    assertFigureSchema({figureVersion: 1, marks: [part]});
    assert(["group", "contourDrawing", "apparatusScene"].includes(part.type), id);
    if (part.type === "group") assert(canUngroup(part));
    if (part.type === "contourDrawing") assert(part.shapes.every(s => s.knots.length >= 2));
  }
  const scope = makePart("scope", 180, 140);
  assert(scope.type === "group" && scope.marks?.some(m => m.type === "signalPlot"));
  const coil = makePart("coil", 80, 90);
  assert(coil.type === "apparatusScene" && coil.units[0].coil?.vertical);
});

test("a linked instrument keeps the same local control after placing, resizing or ungrouping its lab", () => {
  for (const [id, experiment, value] of [
    ["galvanometer", "induction", -0.88], ["thermometer", "neutral", 42], ["balance", "density", 123.45],
  ] as const) {
    const standalone = makePart(id, 190, 150, 0.68);
    assert(isLinked(standalone));
    const lab = initialLab(experiment);
    if (experiment === "density") lab.settings.balance = 1;
    const parent = laboratoryObject(lab, center, page);
    const free = editLayers({figureVersion: 1, page, marks: [parent]}, ["0"], new Set(), "ungroup")!;
    const device = free.doc.marks!.find(m => m.name === standalone.name);
    assert(isLinked(device));
    assert.equal(device.parameters.spec.elements.assembly.type, standalone.parameters.spec.elements.assembly.type);
    for (const m of [standalone, device]) {
      assert(!isLaboratory(m));
      const next = retune(m, {reading: value}).mark;
      assert.equal(next.parameters.spec.state.reading, value);
      assert.equal(next.parameters.scale, m.parameters.scale);
      assert.deepEqual(next.encode, m.encode);
      assert.deepEqual(next.marks[0], m.marks[0]);
      assert.notDeepEqual(next.marks.at(-1), m.marks.at(-1));
      assert.throws(() => retune(m, {reading: 1000}));
    }
  }
});

test("transient playback renders the same editable objects as applying that scene", () => {
  for (const [id, output, position] of [
    ["induction", "all", 0.2], ["population", "all", 3], ["light", "all", 12], ["fall", "graphs", 0.1],
  ] as const) {
    const state = {...initialLab(id), output}, group = laboratoryObject(state, center, page);
    const table = group.marks.find(m => m.type === "table");
    if (table) table.rows![0].cells[0] = {text: "관측", fill: "#eee"};
    const original = structuredClone(group);
    const {marks, skip} = playbackFrames(group)(position);
    if (id === "light") assert.equal(skip, 0);
    if (id === "population") assert(skip > 0);
    const applied = updateLaboratory(group, {...state, position});
    assert.deepEqual([...group.marks.slice(0, skip), ...marks], applied.marks, id);
    assert.deepEqual(group, original);
  }
});

test("the release rig, sensor cable and compressible spring stay editable after an impact", () => {
  const launch = makePart("launcher", 0, 0);
  const fall = laboratoryObject(initialLab("fall"));
  const frame = fall.marks.find(m => m.name === launch.name);
  assert(launch.type === "group" && frame?.type === "group");
  assert.deepEqual(frame.marks!.map(m => m.name), launch.marks!.map(m => m.name));
  assert(launch.marks!.some(m => m.name === "받침과 눈금판"));
  const state = initialLab("impact");
  const start = laboratoryObject({...state, position: 0});
  const compressed = updateLaboratory(start, {...state, position: 30 + state.settings.contact / 2});
  const spring = (m: typeof start) => {
    const layer = m.marks.find(item => item.name === "완충 용수철");
    assert(layer?.type === "drawingGuide" && layer.guides?.[0].kind === "spring");
    return layer.guides[0];
  };
  assert(spring(compressed).from.x > spring(start).from.x);
  assert.deepEqual(spring(compressed).to, spring(start).to);
  const device = compressed.marks.find(m => m.name === "힘 센서");
  assert(device?.type === "apparatusScene");
  const path = apparatusLayout(device).cables[0].knots;
  const moved = apparatusLayout({...device, units: device.units.map(u => ({...u, y: u.y + 15}))}).cables[0].knots;
  assert.equal(moved[0].y, path[0].y + 15);
  assert.deepEqual(moved.at(-1), path.at(-1));
});

test("a moving magnet shares a native device scene with a resizable coil and anchored cables", () => {
  const state = initialLab("induction");
  const mark = laboratoryObject(state, center, page);
  const scene = mark.marks.find(m => m.name === "자석과 코일");
  assert(scene?.type === "apparatusScene");
  const coil = scene.units.at(-1)!;
  assert.equal(coil.kind, "solenoid");
  assert.equal(coil.coil!.turns, state.settings.turns);
  assert.equal(scene.units.filter(u => u.kind === "magnet").length, state.settings.stack);
  const before = apparatusLayout(scene);
  const moved = apparatusLayout({...scene, units: scene.units.map(u => u.id === "coil" ? {...u, x: u.x + 20} : u)});
  assert.equal(before.cables.length, 2);
  for (const [i, {knots}] of moved.cables.entries()) {
    assert.equal(knots[0].x, before.cables[i].knots[0].x + 20);
    assert.deepEqual(knots.at(-1), before.cables[i].knots.at(-1));
  }
  const adjusted = retune(mark, {turns: 400, stack: 3}).mark;
  const changed = adjusted.marks.find(m => m.name === scene.name);
  assert(changed?.type === "apparatusScene");
  assert.equal(changed.units.at(-1)!.coil!.turns, 400);
  assert.equal(changed.units.length, 4);
  assert.notDeepEqual(adjusted.marks.at(-1), mark.marks.at(-1));
});

test("pinning a reading freezes its position, while retuning preserves independent editor changes", () => {
  const state: LabState = {...initialLab("neutral"), readings: [0, 25, 50]};
  const group = laboratoryObject(state, center, page);
  const table = group.marks.at(-1);
  const graph = group.marks.at(-2);
  assert(table?.type === "table" && graph?.type === "signalPlot");
  assert.equal(table.rows!.length, 4);
  assert.deepEqual(observations(state, simulate("neutral", state.settings)), [0, 25, 50]);
  graph.x += 3;
  graph.series[0].stroke = "#333";
  table.rows![0].cells[0] = {text: "부피", fill: "#eee"};
  const scrub = retune(group, {position: 12}).mark;
  assert.deepEqual(scrub.marks.at(-1), table);
  const adjusted = retune(scrub, {acid: 0.75}).mark;
  const plot = adjusted.marks.at(-2), changed = adjusted.marks.at(-1);
  assert(plot?.type === "signalPlot" && changed?.type === "table");
  assert.equal(plot.x, graph.x);
  assert.equal(plot.series[0].stroke, "#333");
  assert.deepEqual(changed.rows![0].cells[0], table.rows![0].cells[0]);
  assert.notDeepEqual(changed.rows![2], table.rows![2]);
  assert.throws(() => retune(group, {readings: [51]}), /측정 지점/);
  assert.throws(() => retune(laboratoryObject(initialLab("redox")), {ions: 3}), /짝수/);
});

test("native charts, tables and science apparatus can be inserted separately and resized", () => {
  const s = initialLab("osmosis");
  for (const [mode, types] of [
    ["table", ["table"]], ["graphs", ["signalPlot", "signalPlot"]], ["results", ["signalPlot", "signalPlot", "table"]],
  ] as const) {
    const m = laboratoryObject({...s, output: mode}, center, page);
    assert.deepEqual(m.marks.map(m => m.type), types);
  }
  for (const id of ["osmosis", "spectrum"] as const) {
    const state: LabState = {...initialLab(id), output: "scene"};
    const mark = laboratoryObject(state);
    const scaled = placeInFrame(mark, {x: 0, y: 0, w: 960, h: 288}, {x: 0, y: 0, w: 480, h: 144}, {x: 0, y: 0});
    const changed = updateLaboratory(scaled, {...state, position: definition(id).axis.to});
    assert.equal(changed.parameters.scale, 0.5);
    const tube = scaled.marks.find(m => m.type === "manometer");
    const spec = scaled.marks.find(m => m.type === "spectrum");
    if (id === "osmosis") {
      assert(tube);
      assert.equal(tube.tubes[0].span, 68);
      assert.equal(tube.tubes[0].left.level, 31.5);
    } else {
      assert(spec);
      assert.equal(spec.width, 247.5);
      assert.equal(spec.rows[0].lines![0].at, 410.17);
    }
  }
});

test("small readings share one ordinate unit across both traces and survive finite tick rounding", () => {
  const weak = simulate("conductivity", {material: 2, area: 1, gap: 5});
  const strong = simulate("conductivity", {material: 0, area: 1, gap: 5});
  const plot = graphs("conductivity", weak);
  assert.deepEqual(plot.factors, [1e3, 1e6]);
  assert.deepEqual(graphs("conductivity", weak, strong).factors, [1, 1]);
  const power = plot.marks[1].series[0];
  assert(power.kind === "curve");
  assert(Math.abs(power.knots.at(-1)!.y - weak.read(6)[1] * 1e6) < 1e-8);
});

test("road playback follows both native graph cursors without accumulating layout offsets or undo entries", () => {
  const settings = initialRoad(), group = roadObject(settings, center, page);
  const graph = group.marks[1];
  assert(graph.type === "signalPlot");
  graph.series[0].stroke = "#ddd";
  const snapshot = structuredClone(group), frame = playbackFrames(group);
  for (const time of [0.7, 0.754, 1.8, 0.7]) {
    const {marks} = frame(time);
    assert.deepEqual(marks, updateRoad(group, {...settings, time}).marks);
    for (const g of marks.slice(1, 3)) {
      assert(g.type === "signalPlot");
      assert.deepEqual(g.xAxis.ticks!.filter(t => t.reading).map(t => t.at), [time]);
    }
    assert.deepEqual(marks.at(-1), snapshot.marks.at(-1));
  }
  assert.deepEqual(group, snapshot);
});

test("road experiments retain the vehicle pen components, spring guide, physical units and native result rows", () => {
  const m = initialRoad(), result = experiment(m);
  const obj = roadObject(m, center, page);
  assert(isRoadLab(obj) && canUngroup(obj));
  const [car, a, b, summary] = obj.marks;
  assert(car.type === "group");
  assert.deepEqual(car.marks!.slice(0, 3).map(q => q.name), ["뒷바퀴", "앞바퀴", "차체"]);
  assert(car.marks!.some(q => q.type === "drawingGuide" && q.guides?.[0].kind === "spring"));
  assert(a.type === "signalPlot" && b.type === "signalPlot" && summary.type === "table");
  assert.equal(summary.rows!.length, 3);
  const trace = a.series.at(-1)!;
  assert(trace.kind === "curve");
  assert(Math.abs(Math.max(...trace.knots.map(k => Math.abs(k.y))) - result.current.peak) < 1e-6);
  const changed = retune(obj, {mass: 360, stiffness: 30, dampingRatio: 0.4, time: 0.75}).mark;
  const draft = roadSettings(changed);
  assert.equal(draft.mass, 360);
  assert.equal(draft.stiffness, 30);
  assert.equal(draft.dampingRatio, 0.4);
  assert.equal(draft.time, 0.75);
  assert.notDeepEqual(changed.marks.at(-1), summary);
  const undamped = updateRoad(changed, {...draft, layout: "graphs", view: "frequency", compare: false, dampingRatio: 0});
  for (const graph of undamped.marks) {
    assert(graph.type === "signalPlot" && graph.series.length === 1);
    const t = graph.series[0];
    assert(t.kind === "curve" && t.knots.some(k => k.breakBefore));
    assert(t.knots.every(k => k.y <= 20 && Number.isFinite(k.y)));
  }
  for (const layout of Object.keys(roadOutputs) as RoadLayout[]) {
    const group = roadObject({...m, layout, compare: false}, center, page);
    assert.equal(roadSettings(group).layout, layout);
  }
  assert(!isRoadLab(makeLab(300, 156)));
  assertFigureSchema({figureVersion: 1, page, marks: [makeLab(300, 156)]});
});

test("extreme controls and observation endpoints produce valid scenes with and without comparison", () => {
  for (const id of experimentIds) {
    const {controls, axis} = definition(id);
    for (const side of ["min", "max"] as const) {
      const original = initialLab(id);
      const state = {...original, position: side === "min" ? axis.from : axis.to,
        settings: Object.fromEntries(controls.map(c => [c.key, c[side]])),
        ...(side === "max" && {baseline: original.settings})};
      const {width, height, marks} = laboratoryPanel(state);
      assertFigureSchema({figureVersion: 1, page: {width, height}, marks});
    }
  }
});
