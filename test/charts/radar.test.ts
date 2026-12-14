import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {Path} from "../../src/workspace/figure-path.js";
import type {RadarChartMark as Chart} from "../../src/charts/radar-types.js";
import {
  makeRadar,
  turnRadar,
  growRadar,
  radarValue,
  radarLeader,
  nearestSpoke,
  removeRadarPart,
} from "../../src/charts/radar-edit.js";
import {
  setRadarValue,
  moveSpoke,
  resizeSpokes,
  readRadarTable,
  radarSheet,
  fitRadar,
  addRadarSeries,
} from "../../src/charts/radar-data.js";
import {radarLayout, radarPath, radarDirection} from "../../src/charts/radar-geometry.js";
import {labelBox} from "../../src/graphics/diagram-label.js";

const base = () => makeRadar(310, 210);
const validate = (m: Chart) =>
  compileFigure(assertFigureSchema({figureVersion: 1, page: {width: 660, height: 420}, marks: [m]}));
const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-7, a + " != " + b);

test("rotated elliptical axes invert both positive and negative values, and drags only use motion along the axis", () => {
  const m = {...base(), axis: {min: -20, max: 60, step: 20, subdivisions: 2}, rotation: -39, aspect: 1.73};
  for (const n of [3, 4, 5, 12, 24]) {
    const chart = resizeSpokes(m, n),
      l = radarLayout(chart);
    for (const q of l.spokes) {
      assert.equal(nearestSpoke(chart, q.end), q.i);
      const p = q.at(l.scale.position(26.73), 81);
      assert.equal(radarValue(l, q.i, p, true), 30);
      assert.equal(radarValue(l, q.i, p), 27);
      near(radarValue(l, q.i, p, false, true), 26.73);
      assert.equal(radarValue(l, q.i, q.at(-10)), -20);
      assert.equal(radarValue(l, q.i, q.at(1000)), 60);
    }
    const a = radarDirection(chart, 0.5);
    assert.equal(turnRadar(chart, a.at(115), true, 0.5), -45);
    assert.equal(turnRadar(chart, a.at(115), false, 0.5), -39);
    assert.equal(growRadar(chart, l.spokes[0].at(16, 20), true), 130);
  }
});

test("a break in a radar series never fills across missing observations or breaks a run at north", () => {
  const pts = [{x: 0, y: -4}, {x: 3, y: 0}, undefined, {x: -2, y: 0}];
  assert.equal(radarPath(pts), "M-2,0L0,-4L3,0");
  assert.equal(radarPath([pts[0], undefined, undefined]), "");
  assert.equal(radarPath([pts[0], pts[1], pts[3]]), "M0,-4L3,0L-2,0Z");
  const m = base();
  assert.equal(radarLayout(removeRadarPart(m, "value:0:2")).traces[0].closed, false);
  const next = addRadarSeries(m);
  assert.equal(radarLayout(next).traces[3].d, "");
  assert.equal(m.series.length, 3);
});

test("reordering carries observations, numeric axis, and the start vertex of an anchored leader together", () => {
  const m = base();
  m.series[1].label = {text: "(가)", leader: true, dx: 55, dy: -38};
  m.series[1].edge = 2;
  const a = moveSpoke(m, 2, 1);
  assert.equal(a.numberSpoke, 3);
  assert.equal(a.spokes[3].text, "공업 지역");
  assert.equal(a.series[1].edge, 3);
  assert.deepEqual(a.series[1].values, [57, 36, 7, 2]);
  const l = radarLayout(a),
    sample = l.traces[1].samples[0]!,
    p = l.traces[1].anchor!;
  const s = radarLeader(l, 1, sample, true);
  assert.equal(s.at, 0.5);
  const moved = radarLeader(l, 1, l.traces[1].samples[2]!);
  const q = radarLayout({...a, series: [a.series[0], moved]}).traces[1].anchor!;
  near(p.x + 55, q.x + moved.label!.dx!);
  near(p.y - 38, q.y + moved.label!.dy!);
  const b = removeRadarPart(a, "spoke:3");
  assert.equal(b.series[1].edge, 2);
  assert.equal(b.numberSpoke, 2);
  assert.equal(removeRadarPart(b, "spoke:0"), b);
  validate(b);
});

test("radar paste handles row and column orientation, retains named styles and conserves gaps", () => {
  const m = base();
  m.series[1].stroke = "#333333";
  const a = readRadarTable(m, "축\t봄\t여름\t가을\nB\t4\t5\t\nA\t1\t2\t−3", true);
  assert.deepEqual(a, readRadarTable(m, "축,B,A\n봄,4,1\n여름,5,2\n가을,,−3"));
  assert.equal(a.series[0].stroke, "#333333");
  assert.deepEqual(a.series[0].values, [4, 5, null]);
  assert.deepEqual(a.series[1].values, [1, 2, -3]);
  assert(a.axis.min! <= -3);
  const sheet = radarSheet(a, ["marks", 0]);
  assert.throws(() => sheet.write({row: 0, col: 1}, [["abc"]]), /B1/);
  const next = sheet.write({row: 3, col: 0}, [["겨울", "1,208", "", "2"]])[0][1] as Chart;
  assert.equal(next.series[0].values[3], 1208);
  assert.deepEqual(next.series[2].values, [null, null, null, 2]);
  assert.equal(next.spokes[3].text, "겨울");
  assert(next.axis.max >= 1208);
  assert(fitRadar(a, true).axis.max < 60);
  assert.equal(a.series.length, 2);
  assert.throws(() => readRadarTable(m, "축,A\n봄,3\n가을,5"), /3~24/);
  assert.throws(() => readRadarTable(m, "축,A\n봄,3\n가을,5\n겨울,7,9"), /열 수/);
  validate(next);
});

test("automatic radar keys stay outside captions and manual keys keep their exact position", () => {
  for (const n of [3, 4, 5, 6, 7, 8, 12, 20, 24])
    for (const rotation of [-70, 0, 15, 30, 75, 120]) {
      const m = {...resizeSpokes(base(), n), rotation};
      const {keys: k, spokes, fs} = radarLayout(m);
      assert(k);
      for (const q of spokes) {
        const b = labelBox(q.name, q.tip, fs, q.dx, q.dy);
        assert(b.x + b.width / 2 < k.x || b.y + b.height / 2 < k.y || b.y - b.height / 2 > k.y + k.height);
      }
      const manual = radarLayout({...m, autoLegend: false}).keys!;
      assert.equal(manual.x, m.legend!.x);
      assert.equal(manual.y, m.legend!.y);
    }
});

test("radar chart text, units, labels, numbers and values support inline edits and compile without broken paths", async () => {
  const m = base();
  m.series[0].label = {text: "도심", leader: true};
  m.series[0].showValues = true;
  m.series[1].marker = "diamond";
  m.axis.title = {text: "(%)"};
  m.grid = "circle";
  const sources = new Map<string, Path>();
  compileFigureInput({figureVersion: 1, marks: [m]}, new Map(), sources);
  const paths = Array.from(sources.values(), (p) => p.slice(2).join("."));
  for (const p of [
    "series.0.name",
    "axis.title.text",
    "spokes.2.text",
    "axis.labels.20",
    "series.0.values.1",
    "series.0.label.text",
  ])
    assert(paths.includes(p), p);
  const svg = await renderSVG(validate(setRadarValue(m, 0, 1, 124)));
  assert(svg.includes("<svg") && !/NaN|Infinity/.test(svg));
  assert.throws(() => validate({...m, spokes: m.spokes.slice(0, 3)}), /축마다/);
  assert.throws(() => validate({...m, numberSpoke: 6}), /눈금/);
  assert.throws(() => validate({...m, radius: 0}));
});
