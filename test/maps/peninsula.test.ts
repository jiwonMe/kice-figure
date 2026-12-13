import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {koreaLayout, koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {areaName, changeLevel, changeScope, showPeninsula} from "../../src/maps/korea-edit.js";
import {frameKorea, frameKoreaPins, groundPoint} from "../../src/maps/map-edit.js";
import {koreaProjector} from "../../src/maps/pin-coordinates.js";
import {scaleMap} from "../../src/maps/map-size.js";

const pin = {lon: 129.8, lat: 41.1, label: "A"};
function peninsula() {
  return showPeninsula({
    type: "koreaMap",
    level: "province",
    x: 0,
    y: 0,
    width: 398,
    height: 500,
    province: "11",
    view: {km: 60, east: 955000, north: 1950000},
    regions: [{id: "11", label: "서울", fill: "#777777"}],
    pins: [pin],
  });
}
test("the north shares the national frame and site projection, independent of boundaries and coast context", () => {
  const m = peninsula();
  assert.equal(areaName(m), "한반도");
  assert(!m.view && !m.province && !m.boundaries);
  const base = koreaLayout(m);
  assert(base.coast && base.north && base.divider);
  assert(!base.interior && !base.context);
  assert.equal(base.paths.length, 17);
  const [x, y] = koreaProjector(m)([pin.lon, pin.lat]);
  assert(x > 0 && x < m.width && y > 0 && y < m.height / 2);
  const adjacent = koreaLayout({...m, peninsula: {neighbors: "adjacent"}});
  const full = koreaLayout({...m, peninsula: {neighbors: "all"}});
  assert(adjacent.context && full.context.length > adjacent.context.length);
  for (const level of ["province", "city", "district"] as const) {
    const changed = changeLevel({...m, boundaries: true, peninsula: {neighbors: "adjacent"}}, level).map;
    const l = koreaLayout(changed);
    assert(l.interior);
    assert.equal(l.context, adjacent.context);
    assert.deepEqual(l.view, base.view);
    assert.equal(l.divider, base.divider);
    assert.equal(l.coast, base.coast);
    assert.deepEqual(groundPoint(changed, {x, y}), {lon: pin.lon, lat: pin.lat});
  }
  assert(!changeScope(m, ["26"]).peninsula);
  assert(!frameKorea(m, ["11"]).peninsula);
  assert.deepEqual(m.regions, [{id: "11", label: "서울", fill: "#777777"}]);
});
test("the dividing line is drawn only on request and never duplicated by administrative edges", () => {
  const m = peninsula();
  for (const border of ["none", "solid", "dashed"] as const) {
    for (const boundaries of [false, true]) {
      const obj = {...m, boundaries, peninsula: {border, strokeWidth: 1.2, fill: "#afafaf"}};
      const l = koreaLayout(obj);
      const marks = koreaMap(obj).marks!.map((q: any) => q.encode.update);
      const divider = marks.filter((q) => q.path?.value === l.divider);
      assert.equal(divider.length, border === "none" ? 0 : 1);
      if (border !== "none") {
        assert.equal(divider[0].strokeWidth.value, 1.2);
        assert.deepEqual(divider[0].strokeDash?.value, border === "dashed" ? [4, 2.5] : undefined);
      }
      assert(marks.some((q) => q.path?.value === l.north && q.fill?.value === "#afafaf"));
      assert(marks.some((q) => q.fill?.value === "#777777"));
      assert.equal(scaleMap(obj, 1.5).peninsula?.strokeWidth, 1.8);
    }
  }
});
test("a crop containing only northern land still renders its coastline, marker and attribution", async () => {
  const m: KoreaMapMark = frameKoreaPins(peninsula(), [0]);
  const l = koreaLayout(m);
  assert.equal(l.paths.length, 0);
  assert(l.north && l.coast);
  const [x, y] = koreaProjector(m)([pin.lon, pin.lat]);
  assert(Math.abs(x - m.width / 2) < 1e-6 && Math.abs(y - m.height / 2) < 1e-6);
  const doc = {figureVersion: 1 as const, page: {width: 398, height: 500}, marks: [m]};
  const svg = await renderSVG(compileFigure(assertFigureSchema(doc)));
  assert.match(svg, /Natural Earth/);
  assert.match(svg, />A</);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.throws(() => assertFigureSchema({...doc, marks: [{...m, peninsula: {border: "hidden"}}]}));
});
