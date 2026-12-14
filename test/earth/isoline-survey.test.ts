import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {makeIsoline} from "../../src/earth/isoline/presets.js";
import {fieldLayout} from "../../src/earth/isoline/layout.js";
import {developField, developSurveys} from "../../src/earth/isoline/open.js";
import {applyGrid} from "../../src/earth/isoline/grid.js";
import {fitTerrain} from "../../src/earth/isoline/fit.js";
import {barLayout} from "../../src/earth/isoline/keys.js";
import {mapDistance, readObservation, surveyProjection} from "../../src/earth/isoline/survey.js";
import {scaleChart} from "../../src/workspace/layer-resize.js";
import type {IsolineMapMark as Field} from "../../src/earth/isoline/types.js";

const frame = makeIsoline(260, 156, 1, "emptyField");
const geo = {west: 126, east: 126.02, south: 33, north: 33.01};
const matrix = {
  geo,
  values: [
    [2, 4, 8],
    [12, 14, 18],
    [22, 24, 28],
  ],
  step: 5,
  generate: true,
};
const surveyed = {...frame, grid: matrix};
const fixtures = [
  "2023-JUN-hangukji-Q10-F01",
  "2023-JUN-hangukji-Q16-F01",
  "2026-JUN-hangukji-Q09-F01",
  "2027-SEP-hangukji-Q12-F01",
];
function load(id: string) {
  const path = new URL(
    "../examples/reference/" + id + ".figure.json",
    import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
  );
  return assertFigureSchema(JSON.parse(readFileSync(path, "utf8")));
}
test("survey coordinates and interpolated values follow the physical frame and reject inverted limits", () => {
  const {width: w, height: h} = frame;
  const p = surveyProjection(frame, geo);
  assert.deepEqual(p.at({x: 0, y: 0}), {lon: 126, lat: 33.01});
  assert.deepEqual(p.point({lon: geo.east, lat: geo.south}), {x: w, y: h});
  for (const t of [
    {x: w * 0.45, y: h * 0.6},
    {x: w / 2, y: 0},
    {x: w, y: h * 1.3},
  ]) {
    const q = p.point(p.at(t));
    assert(Math.hypot(t.x - q.x, t.y - q.y) < 1e-8);
  }
  assert(Math.abs(p.width - 1869) < 3 && Math.abs(p.height - 1109) < 3);
  for (const [x, y, v] of [
    [0, 0, 2],
    [w, h, 28],
    [w / 4, h / 4, 8],
    [w * 0.75, h * 0.5, 16],
    [w, h / 4, 13],
  ]) {
    assert.equal(readObservation(frame, matrix, {x, y}), v);
  }
  assert.equal(readObservation(frame, matrix, {x: -0.1, y: 0}), undefined);
  for (const bad of [{west: 127}, {north: 33}, {east: 180.01}, {south: -91}])
    assert.throws(() => developField({...frame, grid: {...matrix, geo: {...geo, ...bad}}}), /지도 범위/);
});
test("develop nested source surveys once and preserve subsequent free edits", () => {
  const raw = assertFigureSchema({figureVersion: 1, marks: [frame, {type: "group", marks: [surveyed]}]});
  const doc = developSurveys(raw);
  assert.equal(doc.marks![0], raw.marks![0]);
  const group = doc.marks![1];
  assert(group.type === "group");
  const f = group.marks![0] as Field;
  assert(f.lines.length >= 3);
  assert.equal(f.grid?.generate, undefined);
  assert.deepEqual(surveyed.lines, []);
  assert.equal(surveyed.grid.generate, true);
  f.lines[0].knots[0].y += 3.5;
  assert.equal(developSurveys(doc), doc);
  assert.equal(developField(f), f);
  assert.equal(readObservation(f, f.grid!, {x: 0, y: 0}), 2);
});
test("terrain insertion fits a blank frame uniformly and omits editorial annotations from the source", () => {
  const raw = load(fixtures[3]).marks![1] as Field;
  assert(raw.stations?.some((s) => s.symbol === "summit"));
  assert(raw.areas?.length);
  const m = fitTerrain(frame, raw);
  assert(!m.stations && !m.areas && !m.annotations);
  assert(m.width <= frame.width && m.height <= frame.height);
  assert(Math.abs(2 * m.x + m.width - (2 * frame.x + frame.width)) < 1e-5);
  assert(Math.abs(2 * m.y + m.height - (2 * frame.y + frame.height)) < 1e-5);
  assert.equal(m.scaleBar!.text, raw.scaleBar!.text);
  assert(Math.abs(m.width / raw.width - m.scaleBar!.width / raw.scaleBar!.width) < 1e-6);
  assert.deepEqual(m.grid!.values, raw.grid!.values);
  assert.notEqual(m.grid!.values, raw.grid!.values);
  const e = developField(m);
  const resized = scaleChart(e, 0.82);
  assert.deepEqual(resized.grid!.values, m.grid!.values);
  assert.deepEqual(
    resized.lines.map((q) => q.gridLevel),
    e.lines.map((q) => q.gridLevel),
  );
  assert(Math.abs(resized.lines[0].knots[0].y - e.lines[0].knots[0].y * 0.82) < 1e-5);
  const rate = surveyProjection(resized, resized.grid!.geo!).metresPerUnit;
  assert.equal(mapDistance(resized, 249 / rate, true).text, "250 m");
  assert.equal(mapDistance(resized, 1247 / rate).text, "1.247 km");
  assert(Math.abs(mapDistance(resized, 909 / rate, true).width * rate - 1000) < 0.001);
  assert.throws(() => fitTerrain(frame, frame), /경위도/);
});
for (const id of fixtures)
  test(id + " develops the retained elevations into printable editable contours", async () => {
    const raw = load(id);
    assert.equal(raw.marks?.length, 2);
    const doc = assertFigureSchema(developSurveys(raw));
    for (const [index, m] of (doc.marks as Field[]).entries()) {
      const source = raw.marks![index] as Field;
      assert.equal(source.lines.length, 0);
      assert.equal(source.grid?.generate, true);
      const sheet = m.grid!,
        area = sheet.geo!;
      assert.match(area.source!, /GLO-30/);
      assert.match(area.credit!, /Copernicus WorldDEM-30/);
      assert.match(area.notice!, /Article 6/);
      assert.equal(sheet.generate, undefined);
      assert.equal(sheet.labels, "tags");
      assert(m.lines.length > 0 && m.lines.every((q) => q.gridLevel != null && q.knots.length >= 2));
      const projection = surveyProjection(m, area);
      const scale = m.scaleBar!;
      const [value, unit] = scale.text.split(" ");
      assert(Math.abs(scale.width * projection.metresPerUnit - Number(value) * (unit === "m" ? 1 : 1000)) < 1.1);
      const {box: b} = barLayout(scale, m);
      assert(b);
      const {lines, study} = fieldLayout(m);
      const tags = lines.flatMap((l) => l.labels);
      assert.equal(tags.length, area.tags!.length);
      for (const tag of tags) {
        assert(tag.x > 0 && tag.y > 0 && tag.x < m.width && tag.y < m.height);
        assert(tag.x < b.x || tag.y < b.y || tag.x > b.x + b.width || tag.y > b.y + b.height);
      }
      assert(study.rings.length >= 1);
      for (const ring of study.rings) assert(Number.isFinite(readObservation(m, sheet, ring)));
      const modified = applyGrid(m, {...sheet, labels: "none"});
      assert.equal(modified.kept, 0);
      assert(modified.curves.every((q) => !q.labels?.length));
      assert.deepEqual(modified.next.areas, m.areas);
    }
    const svg = await renderSVG(compileFigure(raw));
    const expanded = await renderSVG(compileFigure(doc));
    const ids = (s: string) => s.replace(/clip\d+/g, "clip");
    assert(ids(svg) === ids(expanded));
    assert.doesNotMatch(svg, /NaN|undefined|<image\b/);
  });
