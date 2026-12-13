import assert from "node:assert/strict";
import test from "node:test";
import {compileFigure, assertFigureSchema} from "../../src/index.js";
import {makePiece, devicePieces, glassPieces, placePiece, clickPiece, firstPiece} from "../../src/apparatus/piece-compose.js";
import {apparatusLayout} from "../../src/apparatus/apparatus-geometry.js";
import {glassLayout} from "../../src/apparatus/glass-geometry.js";
import {moveUnit} from "../../src/apparatus/apparatus-edit.js";

test("every individual apparatus and container is a valid, editable native element", () => {
  for (const key of [...devicePieces, ...glassPieces]) {
    const m = makePiece(key, 215, 120, 0.55);
    assert.match(firstPiece(m), /^(units:|vessels:)/);
    compileFigure(assertFigureSchema({figureVersion: 1, marks: [m]}));
  }
});
test("construction snaps to each free end of a pulley, including negative local coordinates", () => {
  const p = makePiece("device-pulley", 150, 75);
  assert(p.type === "apparatusScene");
  const one = clickPiece(p, "device-load", firstPiece(p))!;
  const two = clickPiece(one.next, "device-load", one.key)!.next;
  assert(two.type === "apparatusScene");
  assert.deepEqual(
    two.units.slice(1).map((q) => q.hang?.at),
    ["leftRope", "rightRope"],
  );
  const right = placePiece(p, "device-load", {x: 27, y: 111}, 1)!.next;
  assert(right.type === "apparatusScene");
  assert.equal(right.units[1].hang?.at, "rightRope");
  assert.equal(right.units[1].x, 0);
  const missed = placePiece(right, "device-load", {x: 23, y: 31}, 1)!.next;
  assert(missed.type === "apparatusScene");
  assert(!missed.units[2].hang);
  const left = placePiece(right, "device-load", {x: -25, y: 70}, 1)!.next;
  assert(left.type === "apparatusScene");
  assert.equal(left.units[2].hang?.at, "leftRope");
  const moved = moveUnit(left, 2, 0, 61);
  assert.equal(moved[1].y + moved[2].y, left.units[1].y + left.units[2].y);
  assert.equal(p.units.length, 1);
  const detached = placePiece(right, "device-load", {x: -25, y: 70}, 1, true)!.next;
  assert(detached.type === "apparatusScene");
  assert.equal(detached.units[2].support, undefined);
});
test("a floor supports loads and containers align their real bottoms with different base shapes", () => {
  const m = makePiece("device-floor", 55, 120);
  assert(m.type === "apparatusScene");
  const support = placePiece(m, "device-load", {x: 34, y: -22}, 2)!.next;
  assert(support.type === "apparatusScene");
  const {units} = apparatusLayout(support);
  assert.equal(units[0].pins.seat.y, units[1].base.y);
  assert.equal(units[1].base.x, 34);
  const s = clickPiece(m, "device-stand", firstPiece(m))!.next;
  assert(s.type === "apparatusScene");
  assert.equal(s.units[1].support, m.units[0].id);
  const b = makePiece("glass-beaker", 200, 150);
  const g = placePiece(b, "glass-tube", {x: 105, y: 5}, 1)!.next;
  assert(g.type === "glassware");
  const [a, c] = glassLayout(g).vessels;
  assert.equal(a.bottom + a.base, c.bottom + c.base);
  assert.equal(c.x, 105);
  assert.equal(clickPiece(b, "device-floor"), undefined);
});
