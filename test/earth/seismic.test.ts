import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {sourceState} from "../../src/assistant/seismic.js";
import {stationSheet} from "../../src/earth/seismic/sheet.js";
import {arrangeCaptions, fitStudy} from "../../src/earth/seismic/fit.js";
import {
  toggleCard,
  removeSeismicPart,
  copyStations,
  siteKey,
  captionKey,
  seismicPath,
  pairAt,
} from "../../src/earth/seismic/parts.js";
import {seismicActions} from "../../src/earth/seismic/actions.js";
import {mirrorSection} from "../../src/earth/seismic/edit.js";
import assert from "node:assert/strict";
import test from "node:test";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {makeSeismicMap, makeSeismicSection} from "../../src/earth/seismic/presets.js";
import {
  length,
  radical,
  study,
  studyWarning,
  section,
  candidates,
  quantity,
  dimension,
  dot,
  add,
  rim,
} from "../../src/earth/seismic/geometry.js";
import {
  moveCandidate,
  moveFoot,
  moveSource,
  moveStation,
  moveStudy,
  newStation,
  removeStation,
  rotateDistance,
  setStudy,
} from "../../src/earth/seismic/edit.js";
import {mapCaptions, sectionCaptions} from "../../src/earth/seismic/layout.js";
import {drawingAnchors} from "../../src/workspace/drawing-anchors.js";
import {layerResize} from "../../src/workspace/layer-resize.js";
import type {SeismicMapMark as MapMark, SeismicSectionMark as Section} from "../../src/earth/seismic/types.js";
import {scaleRect} from "../../src/maps/map-scale.js";
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + " ≠ " + b);
const triple = () => makeSeismicMap(260, 220);
const pair = () => makeSeismicMap(260, 220, 1, "seismicPair");
const line = () => makeSeismicSection(260, 220);
const doc = (m: Section | MapMark) => ({figureVersion: 1 as const, page: {width: 560, height: 500}, marks: [m]});
const render = (m: Section | MapMark) => renderSVG(compileFigure(assertFigureSchema(doc(m))));
test("each of the three common chords crosses at a point with the same recovered depth", () => {
  const m = triple(),
    s = study(m)!;
  assert.equal(s.axes.length, 3);
  near(length(s.point!, {x: 187, y: 147}), 0);
  near(s.depth!, 10);
  for (const q of s.axes) {
    for (const end of q.chord!)
      for (const center of [q.a, q.b]) near(length(end, center), center.distance! * m.kmScale);
    near(dot(add(s.point!, q.foot, -1), q.u), 0);
    near(q.power - length(s.point!, q.foot) ** 2, (m.kmScale * s.depth!) ** 2);
  }
});
test("an inverse epicentre move changes all radii, preserves depth through repeated edits and can reset it", () => {
  let m = triple();
  const before = structuredClone(m);
  for (let i = 0; i < 72; i++) {
    const point = {x: 180 + 70 * Math.cos(i / 5), y: 150 + 50 * Math.sin(i / 5)};
    m = moveStudy(m, point);
    const s = study(m)!;
    near(length(s.point!, point), 0);
    near(s.depth!, 10);
    for (const [i, b] of before.stations.entries()) near(length(m.stations[i], b), 0);
  }
  for (const depth of [0, 1, 6, 20]) {
    const point = study(m)!.point!;
    m = moveStudy(m, point, depth);
    near(length(study(m)!.point!, point), 0);
    near(study(m)!.depth!, depth, 1e-5);
  }
  assert.ok(drawingAnchors(m).some((q) => q.key === "epicentre"));
});
test("dragging a chord endpoint can switch sides and its foot projects along the tilted baseline", () => {
  let m = pair();
  m.stations[1].y += 25;
  const start = study(m)!;
  const below = add(start.pair.foot, start.pair.n, -52);
  m = moveStudy(m, below);
  assert.equal(m.construction!.side, -1);
  near(length(study(m)!.point!, below), 0);
  const to = add(add(start.pair.foot, start.pair.n, 200), start.pair.u, -23);
  const result = study(moveFoot(m, to))!;
  near(length(result.point!, add(below, start.pair.u, -23)), 0);
  near(result.pair.height, 52);
  assert.ok(mapCaptions(m).some((q) => q.path[1] === "foot"));
});
test("holding the target while moving a station and rotating a radius never changes the other two stations", () => {
  const m = triple(),
    s = study(m)!;
  const a = m.stations[0];
  const next = moveStation(m, a, {x: 135, y: 202}, true);
  assert.notEqual(a.distance, next.distance);
  const g = study({...m, stations: [next, ...m.stations.slice(1)]})!;
  near(length(g.point!, s.point!), 0);
  near(g.depth!, s.depth!);
  const rotated = rotateDistance(a, {x: a.x, y: a.y + 80}, 3, false, true);
  assert.equal(rotated.distance, a.distance);
  near(rotated.bearing!, -90);
  const scaled = rotateDistance(a, {x: a.x, y: a.y - 80}, 3, true);
  near(scaled.distance!, 27);
  near(rim(scaled, 3).y, a.y - 81);
});
test("nonintersecting, tangent, concentric and collinear inputs hide only impossible points", async () => {
  const m = pair(),
    [a, b] = m.stations;
  a.distance = b.distance = 5;
  assert.ok(studyWarning(m));
  assert.equal(study(m)?.point, undefined);
  assert.ok(!mapCaptions(m).some((q) => q.path[0] === "construction"));
  assert.doesNotMatch(await render(m), /NaN|Infinity/);
  a.distance = b.distance = length(a, b) / (2 * m.kmScale);
  near(study(m)!.pair.height, 0);
  assert.ok(study(m)?.point);
  assert.equal(radical(a, a, 1), undefined);
  const t = triple();
  t.stations.forEach((s) => (s.x = 75));
  assert.match(studyWarning(t)!, /직선/);
  assert.doesNotMatch(await render(t), /NaN|Infinity/);
  const repaired = setStudy(m, ["A", "B"], true);
  assert.ok(study(repaired)?.point);
});
test("adding and deleting stations preserves unrelated choices and never leaves a dangling construction", async () => {
  let m = makeSeismicMap(230, 188, 1, "seismicStations");
  assert.equal(removeStation(m, "A"), m);
  const b = newStation(m);
  m.stations.push(b);
  assert.notEqual(b.id, "A");
  m = setStudy(m, ["A", "B"]);
  assert.ok(study(m)?.point);
  const c = newStation(m, {x: 298, y: 211});
  m.stations.push(c);
  m = setStudy(m, ["A", "B", "C"]);
  assert.ok(study(m)?.point);
  m.candidates = {station: "A", distance: 20};
  const dropped = removeStation(m, "C");
  assert.equal(dropped.construction, undefined);
  assert.ok(dropped.candidates);
  assert.equal(removeStation(dropped, "A").candidates, undefined);
  assert.doesNotMatch(await render(m), /NaN|Infinity/);
});
test("dragging either candidate keeps the other symmetric, with angle steps and independent length lock", () => {
  let m = makeSeismicMap(300, 240, 1, "seismicCandidates");
  for (const i of [0, 1]) {
    const pos = {x: 320, y: 190};
    m = {...m, candidates: moveCandidate(m, i, pos)};
    const {s, ends} = candidates(m)!;
    near(length(ends[i], pos), 0, 1e-5);
    near(ends[0].x + ends[1].x, 2 * s.x);
    near(ends[0].y + ends[1].y, 2 * s.y);
    const p = moveCandidate(m, i, {x: 203, y: 200}, true, true)!;
    assert.equal(p.distance, m.candidates!.distance);
    near(p.bearing! % 15, 0);
  }
  assert.match(mapCaptions(m).at(-1)!.value.text, /km/);
});
test("a focus can cross the observing station, slide at a fixed angle or rotate at a fixed distance", async () => {
  const m = line();
  const p = {x: m.stationX + 51, y: 99};
  const next = moveSource(m, p);
  assert.equal(next.direction, "right");
  near(length(section(next).source, p), 0, 1e-5);
  near(section(moveSource(m, p, true)).depth, (m.distance * 99) / Math.hypot(51, 99));
  const along = moveSource(m, {x: 109, y: 36}, false, true);
  assert.equal(along.angle, m.angle);
  near(section(along).source.y, along.distance * m.kmScale * Math.sin((m.angle * Math.PI) / 180));
  assert.equal(moveSource(next, {x: m.stationX + 12, y: -1}).angle, 0);
  assert.equal(moveSource(next, {x: m.stationX, y: 99}).angle, 90);
  for (const angle of [0, 10, 90]) {
    const svg = await render({...next, angle});
    assert.doesNotMatch(svg, /NaN|Infinity|\{거리\}|\{각도\}/);
  }
});
test("distance tokens and arc geometry follow their owner without writing display values back to JSON", () => {
  const m = line(),
    g = section(m);
  const b = structuredClone(m);
  assert.equal(quantity("{각도}° {거리} / {깊이}", 60, 30, 10.12345), "30° 60 / 10.12");
  assert.equal(quantity("{각도} {거리}", 22), "{각도} 22");
  assert.equal(sectionCaptions(m).find((q) => q.path[0] === "angleLabel")!.value.text, "22°");
  const d = dimension(g.station, g.source, 22);
  near(length(d.label, d.center), 22);
  near((g.station.y + g.source.y + 2 * d.control.y) * 0.25, d.label.y);
  assert.deepEqual(m, b);
});
test("the uniform layer transform scales the entire diagram but preserves km, dip and the scale legend", () => {
  for (const m of [triple(), line()]) {
    const plan = layerResize(doc(m), ["0"], new Map([["0", {x: m.x, y: m.y, w: m.width, h: m.height}]]))!;
    const next = plan.apply({x: 0, y: 0, w: m.width * 2, h: m.height * 2})[0][1] as MapMark | Section;
    near(next.kmScale, m.kmScale * 2);
    if (next.type === "seismicMap") {
      near(study(next)!.depth!, 10);
      near(study(next)!.point!.x, 374);
      assert.equal(next.scaleBar!.km, 20);
    } else {
      near(section(next).depth, section(line()).depth);
      near(next.angle, 22);
      near(next.stationX, 640);
    }
  }
  const r = scaleRect({x: 0, y: 0, km: 20, compact: true}, 22);
  near(r.x + r.width / 2, 11);
});
test("schema rejects duplicate station references and malformed angle and measurement data", () => {
  const m = pair();
  m.construction!.stations = ["A", "A"];
  assert.throws(() => assertFigureSchema(doc(m)));
  assert.throws(() => assertFigureSchema(doc({...line(), angle: 91})));
  assert.throws(() => assertFigureSchema(doc({...line(), kmScale: 0})));
});

test("fitting rescales the map inside the border, preserving all physical distances and editable source tokens", () => {
  const m = triple();
  m.width = 312;
  m.height = 201;
  m.frameWidth = 1.3;
  m.stations[1].label = {text: "B", dx: 0, dy: 0};
  m.construction!.label = {text: "깊이 {깊이}km", dx: 0, dy: 0};
  const copy = structuredClone(m);
  const next = fitStudy(m);
  assert.ok(next.kmScale < m.kmScale);
  near(study(next)!.depth!, 10);
  next.stations.forEach((s, i) => {
    const r = s.distance! * next.kmScale;
    assert.ok(Math.min(s.x, s.y, next.width - s.x, next.height - s.y) > r);
    assert.equal(s.distance, m.stations[i].distance);
    near(length(next.stations[0], s) / next.kmScale, length(m.stations[0], m.stations[i]) / m.kmScale);
  });
  assert.notEqual(next.stations[1].label?.dy || next.stations[1].label?.dx, 0);
  assert.equal(next.construction!.label!.text, "깊이 {깊이}km");
  assert.deepEqual(m, copy);
  const result = arrangeCaptions(next);
  near(study(result)!.depth!, 10);
  assertFigureSchema(doc(result));
});
test("station data imports accept pasted units, assign unique ids, keep references and reject bad areas atomically", () => {
  const m = makeSeismicMap(230, 188, 1, "seismicStations");
  const sheet = stationSheet(m, ["marks", 0]);
  const next = sheet.write({row: 0, col: 0}, [
    ["서울", "30", "140", "25 km", "90°"],
    ["울산", "120", "70", "31", "15°"],
    ["제주", "180", "135", "37", "-15"],
  ])[0][1] as MapMark;
  assert.equal(next.stations[0].id, m.stations[0].id);
  assert.equal(next.stations[0].label?.text, "서울");
  assert.deepEqual(
    next.stations.map((s) => s.bearing),
    [90, 15, -15],
  );
  assert.equal(new Set(next.stations.map((s) => s.id)).size, 3);
  const c = toggleCard(setStudy(next, ["A", "B"]), 0);
  const edited = stationSheet(c, ["marks", 0]);
  assert.throws(() => edited.write({row: 0, col: 2}, [["0", "-2"]]), /D1/);
  assert.equal(c.stations[0].y, 140);
  const cleared = edited.write({row: 0, col: 3}, [[""]])[0][1] as MapMark;
  assert.equal(cleared.construction, undefined);
  assert.equal(cleared.stations[0].distance, undefined);
  assert.match(cleared.stations[0].card!.text, /25/);
  assert.match(c.stations[0].card!.text, /\{거리\}/);
  assertFigureSchema(doc(cleared));
});
test("context actions and deletions stay scoped to a single station, dimension or caption", () => {
  const m = pairAt(toggleCard(triple(), 1), 1);
  const input = structuredClone(m);
  const keys = [siteKey(0), siteKey(1)];
  const q = seismicActions(m, keys)
    .find((a) => a.icon === "study")!
    .run().next as MapMark;
  assert.deepEqual(q.construction?.stations, ["A", "B"]);
  const clone = copyStations(q, [0, 1])!;
  assert.equal(clone.next.stations.length, 5);
  assert.equal(clone.next.stations.at(-1)!.card?.text, m.stations[1].card?.text);
  assert.deepEqual(clone.next.construction, q.construction);
  const removed = removeSeismicPart(m, "quakeCard:1") as MapMark;
  assert.equal(removed.stations[1].card, undefined);
  const cap = captionKey(["candidates", "labels", 1]);
  assert.deepEqual(seismicPath(m, cap), ["candidates", "labels", 1]);
  const hidden = removeSeismicPart(m, cap) as MapMark;
  assert.equal(hidden.candidates!.labels![1].text, "");
  assertFigureSchema(doc(hidden));
  assert.equal(removeSeismicPart(m, "quakeText:stations.0.distance"), undefined);
  assert.deepEqual(m, input);
});
test("mirroring an authored section keeps custom label offsets and hit points consistent in both directions", () => {
  const s = line();
  s.sourceLabel!.dx = 28;
  s.measure!.label!.dx = -33;
  const next = mirrorSection(s);
  assert.equal(next.sourceLabel!.dx, -28);
  assert.equal(next.measure!.label!.dx, 33);
  near(section(next).source.x + section(s).source.x, s.width);
  near(section(next).depth, section(s).depth);
  assert.deepEqual(mirrorSection(next), s);
});
test("a selected derived point can be moved by the AI in one patch with no extra fields or model-side trigonometry", () => {
  const blank = {figureVersion: 1 as const, marks: []};
  const create = (key: string) => (key === "seismicSection" ? line() : triple());
  const task = "세 관측소의 진앙을 구하고 진원 깊이를 13 km로 조절";
  const presets = relatedPresets(task);
  assert.ok(presets.includes("seismicMap"));
  assert.ok(relatedPresets("지진파 입사각과 진원 단면").includes("seismicSection"));
  assert.ok(relatedPresets("두 관측소의 공통현").includes("seismicPair"));
  const inserted = applyResult(
    blank,
    parseResult(JSON.stringify({preset: "seismicMap", set: {source: {x: 177, y: 133, depth: 13}}})),
    {},
    new Map(),
    create,
  ).doc;
  const edit = (value: object, mark = inserted, selected = ["0"]) =>
    applyResult(
      mark,
      parseResult(JSON.stringify({patch: [{op: "replace", path: "/marks/0/source", value}]})),
      {selected},
      new Map(),
      create,
    ).doc.marks![0];
  const shifted = edit({dx: -9, dy: 5}) as MapMark;
  assert.deepEqual(sourceState(shifted), {x: 168, y: 138, depth: 13});
  assert.ok(!Object.hasOwn(shifted, "source"));
  assert.match(
    operationGuide({doc: inserted, scope: {selected: ["0"]}, task: "오른쪽으로 조금", presets: [], create}),
    /marks\/0\/source/,
  );
  assert.throws(() => edit({depth: 8}, inserted, ["1"]), /선택한/);
  assert.throws(() => edit({depth: -2}), /깊이/);
  assert.throws(() => edit({x: "30"}), /숫자/);
  const slice = edit({depth: 12, x: 65}, doc(line())) as Section;
  near(section(slice).source.x, 65, 1e-5);
  near(section(slice).depth, 12, 1e-5);
  assert.throws(() => edit({depth: 10}, doc(pair())), /세 곳/);
  assertFigureSchema(doc(shifted));
});
