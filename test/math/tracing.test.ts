import assert from "node:assert/strict";
import test from "node:test";
import {construct} from "../../src/math/construction.js";
import {coordinates} from "../../src/math/coordinates.js";
import {readSource, setAnnotation} from "../../src/math/source.js";
import {tracingSheet, registerAxes, tracingStyles} from "../../src/math/tracing.js";
import {mathPresets} from "../../src/math/presets.js";

const page = {width: 842, height: 634};
const empty = tracingSheet(mathPresets.mathBlank.dsl, page);

test("a tracing sheet starts blank at the reference aspect and print size", () => {
  const source = readSource(empty);
  const frame = source.frame!;
  assert.equal(source.rows.length, 0);
  assert.ok(Math.abs(frame.height * page.width / frame.width - page.height) < 0.001);
  assert.equal(Math.round(source.mm * 300 / 25.4), page.width);
  assert.equal(readSource(tracingSheet(empty, {width: 60, height: 90})).mm, 10);
  assert.equal(readSource(tracingSheet(empty, {width: 6000, height: 2500})).mm, 300);
});

test("the unit can be picked along either axis with a small transverse error", () => {
  const origin = {x: 296, y: 421};
  for (const unit of [{x: 294, y: 321}, {x: 396, y: 424}, {x: 196, y: 421}]) {
    const dsl = registerAxes(empty, page, origin, unit);
    const s = readSource(dsl);
    assert(s.meta.get("axes"));
    const c = coordinates(s.frame!, page);
    assert.deepEqual(c.world(origin), {x: 0, y: 0});
    assert.deepEqual(c.world({x: 296, y: 321}), {x: 0, y: 1});
    assert.equal(registerAxes(dsl, page, origin, unit), dsl);
  }
  assert.throws(() => registerAxes(empty, page, origin, origin), /한 단위/);
  const drawn = construct(empty, "point", [origin]).dsl;
  assert.throws(() => registerAxes(drawn, page, origin, {x: 123, y: 321}), /그리기 전에/);
});

test("tracing defaults leave earlier edits intact, preserve dashes and retain the path binding", () => {
  const circle = construct(empty,"circle",[{x:0,y:0},{x:2,y:0}]).dsl;
  const stamped = tracingStyles(readSource(empty), circle);
  const src = readSource(stamped);
  assert.equal(src.notes.get("O")?.fields.pointSize, "0");
  assert.equal(src.notes.get("c")?.fields.lineWidth, "2.1");
  const edited = setAnnotation(stamped,"c",{lineWidth: 4});
  const withPoint = construct(edited,"point",[{id:"c",x:0,y:2,t:0.25}]).dsl;
  const after = tracingStyles(readSource(edited),withPoint);
  const dash = construct(after,"dashed",[{x:0,y:0,id:"O"},{x:0,y:2,id:"P"}]).dsl;
  const s = readSource(tracingStyles(readSource(after),dash));
  assert.equal(s.notes.get("c")?.fields.lineWidth, "4");
  assert.equal(s.byId.get("P")?.kind, "PointOnPath");
  assert.equal(s.notes.get("OP")?.fields.lineWidth, "1.1");
  assert.equal(s.notes.get("OP")?.fields.lineDash, "[4,3]");
});
