import test from "node:test";
import assert from "node:assert/strict";
import type {SpectrumMark} from "../../src/chemistry/spectrum-types.js";
import {addSpectrumPart, removeSpectrumPart} from "../../src/chemistry/spectrum-edit.js";
import {shiftWavelength, spectrumLayout, separationLabel} from "../../src/chemistry/spectrum-geometry.js";

const spectrum: SpectrumMark = {
  type: "spectrum",
  x: 40,
  y: 60,
  width: 360,
  min: 599.994,
  max: 600.006,
  step: 0.00001,
  references: [{id: "R", at: 600.002}],
  rows: [
    {id: "A", y: 0, height: 32, lines: [{id: "a", at: "R"}]},
    {id: "C", y: 45, height: 32, lines: [{id: "c", at: 599.998, separation: {reference: "R", label: {text: "auto"}}}]},
  ],
};

test("linked spectral lines and differences share one wavelength scale", () => {
  const layout = spectrumLayout(spectrum);
  assert.ok(Math.abs(layout.sections[0].lines[0].x - 240) < 1e-6);
  const delta = layout.sections[1].lines[0].measure!.delta;
  assert.equal(separationLabel("auto", delta), "0.004");
  assert.equal(shiftWavelength(spectrum, 599.998, 1, true), 599.99801);
  assert.equal(shiftWavelength(spectrum, 599.998, 30), 599.999);
  assert.equal(shiftWavelength(spectrum, 599.998, -1000), spectrum.min);
  const released = removeSpectrumPart(spectrum, "ref:R");
  assert.equal(released.rows[0].lines[0].at, 600.002);
  assert.equal(released.rows[1].lines[0].separation, undefined);
  assert.deepEqual(released.references, []);
  assert.throws(() => spectrumLayout({...spectrum, references: []}), /Unknown reference/);
  assert.throws(() => spectrumLayout({...spectrum, min: 601}), /positive span/);
});
test("deleting a spectral line also removes attached brackets", () => {
  const added = addSpectrumPart(spectrum, "line", 1);
  const grouped = addSpectrumPart(added.next, "range", 1);
  assert.equal(spectrumLayout(grouped.next).sections[1].brackets.length, 1);
  const next = removeSpectrumPart(grouped.next, added.key);
  assert.equal(next.rows[1].lines.length, 1);
  assert.equal(next.rows[1].ranges?.length, 0);
  assert.equal(next.rows[0].lines[0].at, "R");
});
