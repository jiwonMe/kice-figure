import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {type FigureSpec, type WorldMapMark} from "../../src/index.js";

function sourceMarks(name: string) {
  const url = new URL(
    "../examples/reference/" + name + "-F01.figure.json",
    import.meta.resolve("kice-figure/schema/figure-v1.schema.json"),
  );
  const {marks = []}: FigureSpec = JSON.parse(readFileSync(url, "utf8"));
  return marks;
}
function historyMaps(name: string) {
  const marks = sourceMarks(name);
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
test("city clues and route cards preserve the printed site identifiers without giving away the answers", () => {
  const [m] = sourceMarks("2025-CSAT-dongasa-Q20");
  assert.ok(m.type === "worldMap" && m.pins);
  assert.deepEqual(
    m.pins.map((p) => p.placeLabel?.text),
    ["(가)", "(나)", "(다)"],
  );
  assert.ok(m.pins.every((p) => p.label && p.card?.connector === "elbow"));
  assert.deepEqual(m.rivers?.names, ["Yellow", "Yangtze"]);
  const [journey, key] = sourceMarks("2023-SEP-dongasa-Q19");
  assert.ok(journey.type === "worldMap" && journey.pins);
  assert.ok(key.type === "symbolLegend" && key.entries[0].symbol === "arrow");
  assert.equal(journey.pins.filter((p) => p.placeLabel && p.card).length, 5);
  assert.equal(journey.pins[1].label, "(가)");
  assert.equal(journey.pins[1].placeLabel?.text, "도쿄");
  assert.deepEqual(
    journey.routes?.map((r) => [r.from, r.to]),
    [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ],
  );
  assert.ok(journey.routes?.every((r) => r.mode === "curve" && r.arrow === "end" && r.dash?.length));
});
test("period headings and numbered cards preserve the five cities and the order of travel", () => {
  const [m] = sourceMarks("2023-CSAT-segyesa-Q14");
  assert.ok(m.type === "worldMap" && m.pins);
  assert.deepEqual(
    m.pins.map((p) => p.placeLabel?.text),
    ["튀니스", "세비야", "오랑", "카이로", "다마스쿠스"],
  );
  assert.ok(m.pins.every((p) => p.card?.titleSize && p.card.fitLines && p.leader));
  assert.ok(m.pins[4].label.includes("[[(가)]]"));
  const [route, legend] = sourceMarks("2024-SEP-segyesa-Q16");
  assert.ok(route.type === "worldMap" && route.pins);
  assert.ok(legend.type === "symbolLegend" && legend.entries[0].symbol === "sequence");
  assert.deepEqual(
    route.pins.map((p) => p.card?.badge),
    ["1", "2", "3", "4"],
  );
  assert.ok(route.pins.every((p) => p.card?.connector === "dashed" && p.card.leaderHalo && p.leader));
  assert.equal(route.pins.filter((p) => p.label.includes("__황제__")).length, 3);
});
