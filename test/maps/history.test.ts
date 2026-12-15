import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {type FigureSpec, type WorldMapMark} from "../../src/index.js";

function historyMaps(name: string) {
  const url = new URL(
    "../examples/reference/" + name + "-F01.figure.json",
    import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
  );
  const {marks = []}: FigureSpec = JSON.parse(readFileSync(url, "utf8"));
  const maps = marks.filter((m): m is WorldMapMark => m.type === "worldMap");
  assert.equal(marks.filter((m) => m.type === "symbolLegend").length, maps.length);
  for (const m of maps) {
    assert.equal(m.borders, false);
    assert.ok(m.pins?.some((p) => p.symbol === "capital"));
  }
  return maps;
}

test("East Asian history maps use editable coast-clipped frontiers and separately labelled capitals", () => {
  const [first] = historyMaps("2023-JUN-dongasa-Q04");
  const pair = historyMaps("2025-SEP-dongasa-Q08");
  assert.equal(pair.length, 2);
  assert.equal(pair[0].scale, pair[1].scale);
  const labels = [first, ...pair].map((m) => {
    assert.ok(m.routes && m.routes.length >= 6);
    for (const r of m.routes) assert.ok(r.boundary === "land" && r.dash?.length);
    return m.pins!.filter((p) => p.symbol === "capital").map((p) => p.label);
  });
  assert.deepEqual(labels, [["흥경", "카이펑"], ["변경\n(카이펑)"], ["임안\n(항저우)"]]);
});
test("ancient western Asia keeps territory tints, historical lakes, city names and attribution independent", () => {
  const [m] = historyMaps("2023-JUN-segyesa-Q07");
  assert.equal(new Set(m.zones?.slice(0, 3).map((z) => z.fill)).size, 3);
  assert.deepEqual(
    m.zones?.slice(3).map((z) => z.name),
    ["원도에 표시된 아랄해", "원도에 표시된 발하시호"],
  );
  assert.deepEqual(
    m.pins!.filter((p) => p.symbol === "capital").map((p) => p.label),
    ["크테시폰", "푸루샤푸라"],
  );
  assert.ok(m.pins!.some((p) => p.label.includes("The New Atlas of World History")));
});
