import assert from "node:assert/strict";
import test from "node:test";
import {cardFootprint, planCards, type CardPlacement} from "../../src/maps/card-plan.js";
import {keepPrintedMapOnPage, printBounds} from "../../src/maps/fit-paper.js";
import {labelBox, mapItems, overlap} from "../../src/maps/map-labels.js";
import {placeItem} from "../../src/maps/place-label.js";
import type {WorldMapMark} from "../../src/maps/world-types.js";

const page = {width: 540, height: 360};
const base: WorldMapMark = {
  type: "worldMap",
  x: 20,
  y: 20,
  width: 500,
  height: 320,
  centralMeridian: 30,
  scale: 2,
  equator: 163,
  fontSize: 14,
  pins: [
    [12, 2],
    [-66, -45],
    [75, 49],
    [110, -55],
    [21, 55],
    [-67, 36],
  ].map(([lon, lat], i) => ({
    lon,
    lat,
    label: "지역 " + (i + 1) + "의 활동 내역과\n인접 지역의 사례",
    radius: 4,
    dx: 10,
    dy: -28,
    placeLabel: {text: "도시 " + i, fontSize: 11, dx: 0, dy: -19},
    card: {
      width: 115 + (i % 3) * 20,
      height: i === 0 ? 121 : 40,
      badge: String(6 - i),
      badgeX: i === 0 ? -15 : undefined,
      attachment: {side: "right" as const, at: 0.2},
      connector: "dashed" as const,
    },
  })),
};
const ids = base.pins!.map((_, i) => "pin:" + i);
for (const placement of ["left", "right", "top", "bottom", "columns", "rows", "around"] as CardPlacement[]) {
  test("map card " + placement + " preserves pin positions, order, manual settings and printed extents", () => {
    const m = planCards(base, mapItems(base, []), ids, {placement, gap: 11});
    const items = mapItems(m, []);
    assert.equal(items.length, ids.length);
    assert.notDeepEqual(m.pins, base.pins);
    for (const [i, item] of items.entries()) {
      const p = base.pins![i];
      assert.deepEqual(m.pins![i], {...p, dx: item.dx, dy: item.dy});
      const b = cardFootprint(item);
      for (const [j, other] of items.entries()) {
        const site = placeItem(other)!;
        assert.equal(overlap(b, labelBox(site)), 0);
        if (i !== j) assert.equal(overlap(b, cardFootprint(other)), 0);
      }
    }
    const fit = keepPrintedMapOnPage(m, page, []);
    const b = printBounds(fit, []);
    assert.ok(
      fit.x + b.x >= 0 &&
        fit.y + b.y >= 0 &&
        fit.x + b.x + b.width <= page.width &&
        fit.y + b.y + b.height <= page.height,
    );
    assert.equal(keepPrintedMapOnPage(fit, page), fit);
    assert.deepEqual(
      fit.pins!.map((p) => [p.lon, p.lat]),
      m.pins!.map((p) => [p.lon, p.lat]),
    );
    assert.equal(fit.pins![0].card!.badge, "6");
  });
}
test("only chosen notes move, including when an unselected note already occupies the margin", () => {
  const positioned = planCards(base, mapItems(base, []), ids.slice(0, 1), {placement: "left", outside: true});
  const next = planCards(positioned, mapItems(positioned, []), ids.slice(1, 5), {placement: "left", outside: true});
  assert.deepEqual(next.pins![0], positioned.pins![0]);
  assert.deepEqual(next.pins![5], positioned.pins![5]);
  const [first, ...rest] = mapItems(next, []).map(cardFootprint);
  for (const box of rest.slice(0, 4)) {
    assert.ok(box.x + box.width < 0);
    assert.equal(overlap(box, first), 0);
  }
  const ordered = mapItems(next, [])
    .slice(1, 5)
    .sort((a, b) => a.y - b.y);
  assert.ok(ordered.every((q, i) => !i || cardFootprint(q).y > cardFootprint(ordered[i - 1]).y));
  assert.equal(planCards(base, mapItems(base, []), [], {placement: "around"}), base);
});
