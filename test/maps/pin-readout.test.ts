import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, compileFigure, renderSVG} from "../../src/index.js";
import {compileFigureInput} from "../../src/compile.js";
import type {TextSources} from "../../src/print/text-source.js";
import type {WorldMapMark, MapPin} from "../../src/maps/world-types.js";
import {mapItems, occupiedLabelBox, arrangeLabels, labelIssues} from "../../src/maps/map-labels.js";
import {cardViewport} from "../../src/maps/card-edit.js";
import {dragMap} from "../../src/maps/map-drag.js";
import {scaleMap} from "../../src/maps/map-size.js";
import {pinDataText, readPinData, placePinData} from "../../src/maps/pin-data.js";
import {readoutLayout, readoutText, readoutBox, showReadouts} from "../../src/maps/pin-readout.js";
const base: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 520,
  height: 300,
  equator: 153,
  centralMeridian: 150,
  scale: 1.44,
  fontSize: 16,
};
const text = "기호,경도,위도,규모\nA,126.96,37.58,0\nB,-70.32,-24.52,8.3";
test("numeric observations can be labelled without switching to area symbols", async () => {
  const sites = readPinData(base, text, false, "readout");
  assert.deepEqual(sites.errors, []);
  const m = placePinData(sites);
  assert(!m.pinScale);
  assert.deepEqual(m.pins!.map(readoutText), ["0", "8.3"]);
  assert(m.pins!.every((p) => p.readout));
  const updated = readPinData(m, pinDataText(m).replace("8.3", "7.9"));
  assert(!updated.map.pinScale);
  assert.equal(readoutText(updated.map.pins![1]), "7.9");
  const spec = {figureVersion: 1 as const, page: {width: 525, height: 310}, marks: [m]};
  const paths: TextSources = new Map();
  compileFigureInput(spec, undefined, paths);
  assert([...paths.values()].some((p) => p.join("/") === "marks/0/pins/1/readout/text"));
  assert.match(await renderSVG(compileFigure(assertFigureSchema(spec))), />8\.3</);
});
test("paper notes have their own drag offsets and stay attached to their title, even across a batch move", () => {
  const korea = {type: "koreaMap" as const, level: "province" as const, x: 0, y: 0, width: 326, height: 452};
  const m = placePinData(
    readPinData(korea, "기호,경도,위도,값\nA,126.98,37.57,50\nB,129.08,35.18,400", false, "readout"),
  );
  const ids = ["pin:0", "pin:1"];
  const [first] = mapItems(m, []);
  const box = readoutBox(first)!;
  const hit = {part: "readout" as const, id: ids[0]},
    origin = {x: 0, y: 0};
  const moved = dragMap(m, hit, origin, {x: 21, y: 5}, ids, true);
  for (const [i, p] of moved.pins!.entries()) {
    const q = m.pins![i];
    assert.deepEqual(p, {...q, readout: {...q.readout, dx: 21, dy: 0}});
  }
  const shifted = dragMap(moved, {...hit, part: "label"}, origin, {x: 9, y: 5}, ids);
  const after = readoutBox(mapItems(shifted, [])[0])!;
  assert(Math.abs(after.x - box.x - 30) < 1e-5 && Math.abs(after.y - box.y - 5) < 1e-5);
  const reset = dragMap(shifted, hit, origin, {x: 9, y: 4}, ids, false, true);
  assert.equal(reset.pins![0].readout!.dx, undefined);
  assert(showReadouts(reset, ids, false).pins!.every((p) => !p.readout));
  assert.deepEqual(
    m.pins!.map((p) => p.value),
    [50, 400],
  );
});
test("label collision checks, fitting and resizing include the whole printed value without changing its data", () => {
  const p: MapPin = {
    lon: 150,
    lat: 0,
    label: "A",
    value: 125,
    readout: {text: "매우 긴 설명\n125 mm", dx: 200, width: 135, height: 52, strokeWidth: 1.1},
  };
  const d = readoutLayout(p, 16)!;
  assert(d.height >= 52 && d.width >= 135);
  const m = {...base, pins: [p]};
  const items = mapItems(m, []);
  const b = occupiedLabelBox(items[0]);
  assert(b.width > 260);
  assert(cardViewport(m, items).w > m.width);
  assert(labelIssues(m, items).get("pin:0")?.includes("도곽 밖"));
  const next = arrangeLabels(m, items);
  assert(!labelIssues(next, mapItems(next, [])).get("pin:0")?.includes("도곽 밖"));
  const x = scaleMap(m, 2).pins[0];
  assert.equal(x.readout!.width, 270);
  assert.equal(x.readout!.dx, 400);
  assert.equal(x.value, 125);
  assert.equal(m.pins[0].readout!.width, 135);
});
