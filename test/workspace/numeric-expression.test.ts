import test from "node:test";
import assert from "node:assert/strict";
import {numericExpression as read} from "../../src/workspace/numeric-expression.js";
test("numeric inspector accepts precise dimensions and arithmetic with precedence", () => {
  assert.equal(read(" １２.５ × (8 + 2) ÷ 2 "), 62.5);
  assert.equal(read("−3.25 + .75 * -2"), -4.75);
  assert.equal(read("1e-5"), 0.00001);
  assert.equal(read("35-15/3*2"), 25);
  assert.equal(read("0"), 0);
});
test("a malformed formula never produces a value for the figure", () => {
  for (const text of [
    "",
    " ",
    "0x10",
    "3..1",
    "1/0",
    "3/0*0",
    "4+",
    "()",
    "(2+3",
    "2*(3))",
    "30 40",
    "'23'",
    "π",
    "1e309",
    "-".repeat(132) + "1",
  ])
    assert.equal(read(text), undefined, text);
});
