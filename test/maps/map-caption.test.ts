import test from "node:test";
import assert from "node:assert/strict";
import {assertFigureSchema, type WorldMapMark} from "../../src/index.js";
import {mapItems, changeLabels, labelBox} from "../../src/maps/map-labels.js";
import {regionLabel} from "../../src/maps/map-regions.js";
import {pinMarks} from "../../src/maps/map-symbols.js";
import {leaderJoint} from "../../src/maps/map-leader.js";
import {scaleMap} from "../../src/maps/map-size.js";

const label = "변경\n(카이펑)";
const original: WorldMapMark = {
  type: "worldMap",
  x: 0,
  y: 0,
  width: 450,
  height: 270,
  centralMeridian: 114,
  equator: 135,
  scale: 2,
  countries: [{id: "156", label, dx: 84, dy: 20, fontSize: 20, haloWidth: 0, leader: true, leaderStyle: "elbow"}],
  pins: [{label, lon: 114, lat: 34, dy: 0, symbol: "none", fontSize: 20}],
};
const point = {id: "156", x: 80, y: 75};
const styled = changeLabels(original, ["156", "pin:0"], () => ({
  labelFont: "gothic-native",
  labelLeading: 1.5,
})) as WorldMapMark;
const spec = (m: WorldMapMark) => ({figureVersion: 1, page: {width: 450, height: 270}, marks: [m]});
test("place names and pin captions preserve a common print face, baseline spacing and leader alignment", () => {
  assertFigureSchema(spec(styled));
  const row = styled.countries![0],
    pin = styled.pins![0];
  const marks = [regionLabel(row, point.x, point.y, 11), pinMarks(pin, 164, 95, 11, "black")];
  for (const list of marks) {
    const text = list.filter((m) => m.type === "text").map((m) => m.encode!.update!);
    assert.equal(text.length, 2);
    assert.deepEqual(
      text.map((t) => t.y),
      [{value: 80}, {value: 110}],
    );
    assert.deepEqual(
      text.map((t) => t.font),
      [{value: "kice:gothic-native"}, {value: "kice:gothic-native"}],
    );
  }
  assert.equal(leaderJoint({...row, leaderLine: 2}, point, 20)!.edge.y, 110);
  assert.deepEqual(
    mapItems(styled, [point]).map((i) => labelBox(i).height),
    [53, 53],
  );
  assert.equal(original.pins![0].labelLeading, undefined);
  assert.equal(original.countries![0].labelFont, undefined);
  const twice = scaleMap(styled, 2);
  assert.deepEqual(
    mapItems(twice, [point]).map((i) => labelBox(i).height),
    [106, 106],
  );
  assert.equal(twice.pins![0].labelLeading, 1.5);
});
test("invalid face or line spacing cannot reach print rendering", () => {
  for (const patch of [{labelFont: "no-such-font"}, {labelLeading: 0}, {labelLeading: 4.5}]) {
    for (const key of ["countries", "pins"] as const) {
      assert.throws(() => assertFigureSchema(spec({...original, [key]: [{...original[key]![0], ...patch}]})));
    }
  }
});
