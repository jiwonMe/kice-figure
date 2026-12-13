import test from "node:test";
import assert from "node:assert/strict";
import {Resvg} from "@resvg/resvg-js";
import {compileFigure, renderSVG} from "../../src/index.js";
import {bedAt} from "../../src/earth/strata-fault.js";
import {strataLayout} from "../../src/earth/strata-geometry.js";
import {draftStrata, placeFault, slideFault, resizeSection, splitBed, removeStrataPart} from "../../src/earth/strata-edit.js";

const section = () => {
  const m = draftStrata(2, 2, 200, 160, 20, 1, 4);
  for (let i = 0; i < 4; i++) m.beds[i].fill = ["#ffeecc", "#223355", "#cc7788", "#ccbb33"][i];
  return m;
};
test("a fault cuts only the requested beds, with matching visual and hit-test geometry", async () => {
  const {next} = placeFault(section(), {x: 47, y: 39}, {x: 122, y: 167})!;
  const f = next.fault;
  assert.equal(f.first, "B2");
  assert.equal(f.last, "B4");
  for (const dy of [-20, 0, 18]) {
    const m = {...next, fault: {...f, throw: dy}};
    const layout = strataLayout(m);
    const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 204, height: 164}, marks: [m]}));
    const pixels = new Resvg(svg).render().pixels;
    for (const x of [17, 172])
      for (let y = 5; y < 160; y += 10) {
        const p = bedAt(layout.contacts, layout.fault, {x, y});
        const localY = y < 40 || x < 47 ? y : Math.max(40, Math.min(159, y - dy));
        assert.equal(p, Math.floor(localY / 40));
        const start = ((2 + y) * 204 + x + 2) * 4;
        assert.equal("#" + pixels.subarray(start, start + 3).toString("hex"), m.beds[p].fill);
      }
    assert.equal(layout.fault!.edgePoint(2, 123)?.y, 80 + dy);
    assert.equal(layout.fault!.edgePoint(1, 123)?.y, 40);
  }
});
test("the two clips split a curved roof without replacing its path", async () => {
  const m = section();
  m.beds[0].bottom = {y: 34, endY: 38, points: [{x: 89, y: 27}], amplitude: 1, wavelength: 32};
  const {next} = placeFault(m, {x: 108, y: 156}, {x: 69, y: 31})!;
  const n = {...next, fault: {...next.fault, throw: 17, arrows: true, label: {text: "*f*"}}};
  const layout = strataLayout(n);
  assert.equal(layout.fault!.start.y, layout.contacts[1].at(69));
  assert.match(layout.fault!.left, /C/);
  assert.match(layout.fault!.right, /C/);
  const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 204, height: 164}, marks: [n]}));
  assert.doesNotMatch(svg, /NaN|undefined|<image/);
  const widened = resizeSection(n, 400);
  assert.equal(widened.fault!.startX, 138);
  assert.equal(widened.fault!.endX, 216);
  const moved = slideFault(n, -120);
  assert.equal(moved.fault!.startX, 0);
  assert.equal(moved.fault!.endX, 39);
  const snapped = slideFault(n, -20, "startX", true);
  assert.equal(snapped.fault!.startX, snapped.fault!.endX);
  assert.equal(removeStrataPart(n, "fault").fault, undefined);
});
test("the range survives splits, merges and deleting a host bed", () => {
  const {next} = placeFault(section(), {x: 48, y: 40}, {x: 105, y: 120})!;
  const split = splitBed(next, 2, 60, 104)!;
  assert.equal(split.next.fault!.last, "B5");
  const merged = removeStrataPart(split.next, split.key);
  assert.equal(merged.fault!.last, "B3");
  const trimmed = removeStrataPart(merged, "beds:B2");
  assert.equal(trimmed.fault!.first, "B1");
  assert.throws(() => strataLayout({...merged, fault: {...merged.fault!, last: "B1"}}), /순서/);
});

test("fault handles switch beds and can leave through either side inside a bed", async () => {
  for (const x of [0, 200]) {
    const placed = placeFault(section(), {x: 135, y: 42}, {x, y: 146})!;
    assert.equal(placed.fault.end.y, 146);
    assert.equal(placed.next.fault.last, "B4");
    assert.equal(placed.next.fault.endAt, 0.65);
    const clipped = slideFault(placed.next, 0, "endX", false, -45);
    assert.equal(clipped.fault!.last, "B3");
    assert.equal(strataLayout(clipped).fault!.end.y, 101);
    const reattached = slideFault(clipped, 80 - x, "endX", false, -20);
    assert.equal(reattached.fault!.last, "B2");
    assert.equal(reattached.fault!.endAt, undefined);
    const m = {...clipped, fault: {...clipped.fault!, throw: 13}};
    const svg = await renderSVG(compileFigure({figureVersion: 1, page: {width: 204, height: 164}, marks: [m]}));
    const pixels = new Resvg(svg).render().pixels;
    // Sample the fills away from the painted fault itself, which passes through (183, 85).
    for (const u of [17, 194])
      for (const v of [17, 54, 69, 85, 102, 114, 137]) {
        const scene = strataLayout(m),
          index = bedAt(scene.contacts, scene.fault, {x: u, y: v});
        const k = (204 * (v + 2) + u + 2) * 4;
        assert.equal("#" + pixels.subarray(k, k + 3).toString("hex"), m.beds[index].fill);
      }
    const top = placeFault(placed.next, {x, y: 26}, {x: 100, y: 120})!;
    assert.equal(top.fault.start.y, 26);
    assert.equal(top.next.fault.endAt, undefined);
  }
});
