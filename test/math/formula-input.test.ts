import assert from "node:assert/strict";
import test from "node:test";
import {insertVariable} from "../../src/math/formula-input.js";

test("inserting a variable respects a selection, powers and the input caret", () => {
  const use = (expr: string, from: number, to = from) => insertVariable(expr, "a", from, to).expr;
  assert.equal(use("2*x+3", 0, 1), "(${a})*x+3");
  assert.equal(use("x", 0), "(${a})*x");
  assert.equal(use("x", 1), "x*(${a})");
  assert.equal(use("x^2", 2, 3), "x^(${a})");
  assert.equal(use("y = x", 0), "y = (${a})*x");
  assert.equal(use("sin(x)", 2), "(${a})*sin(x)");
  assert.equal(use("sin(x)", 3), "(${a})*sin(x)");
  assert.equal(use("sin(x)", 4, 5), "sin((${a}))");
  assert.equal(use("x + ", 4), "x + (${a})");
});
test("a partial binding or a number containing a decimal stays one editable unit", () => {
  assert.equal(insertVariable("x+${abc}", "v", 5, 6).expr, "x+(${v})");
  assert.equal(insertVariable("1.67*x", "k", 2, 2).expr, "(${k})*x");
  assert.equal(insertVariable("x+1e-3", "k", 4, 4).expr, "x+(${k})");
  assert.equal(insertVariable("1.67*x", "v", 2, 3).expr, "(${v})*x");
  assert.equal(insertVariable("x+1e-3", "v", 5, 6).expr, "x+(${v})");
  assert.equal(insertVariable("cos(x)", "v", 0, 2).expr, "(${v})*(x)");
  assert.equal(insertVariable("g(x)=2*x", "v", 0, 6).expr, "g(x)=(${v})*x");
  assert.throws(() => insertVariable("x", "not valid", 0, 0));
});
