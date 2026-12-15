import assert from "node:assert/strict";
import {test} from "node:test";
import {course, definition, experimentIds, initialSettings, type ExperimentId, type Settings} from "../../src/integrated/catalog.js";
import {atFraction, formatted, fractionAt, positionAt, positions, simulate, toCsv} from "../../src/integrated/model.js";
import {neutralPoint} from "../../src/integrated/changes.js";
import {wavelengths} from "../../src/integrated/foundations.js";

const run = (id: ExperimentId, patch: Settings = {}) => simulate(id, {...initialSettings(id), ...patch});
const close = (a: number, b: number, tolerance = 1e-7) =>
  assert(Math.abs(a - b) < tolerance, a + " ≠ " + b);

test("the experiment control ranges, major events, plots and CSV agree", () => {
  for (const level of [1, 2]) assert.equal(experimentIds.filter(id => course(id) === level).length, 9);
  for (const id of experimentIds) {
    const {axis, controls, comparison} = definition(id);
    const initial = initialSettings(id), baseline = {...initial, ...comparison};
    const {from, to, discrete} = axis;
    assert.equal(positionAt(id, from - 1), from);
    assert.equal(positionAt(id, to + 1), to);
    close(atFraction(id, fractionAt(id, axis.initial)), axis.initial);
    assert.equal(controls.filter(c => baseline[c.key] !== initial[c.key]).length, 1, id);
    for (const settings of [initial, baseline, ...(["min", "max"] as const).map(side =>
      Object.fromEntries(controls.map(c => [c.key, c[side]])))]) {
      const trial = simulate(id, settings);
      const xs = positions(id, trial);
      assert.equal(xs[0], from);
      assert.equal(xs.at(-1), to);
      for (const {at} of trial.events) assert(xs.some(x => Math.abs(x - at) < 1e-8), id + " " + at);
      for (const [i, x] of xs.entries()) {
        if (i) assert(x > xs[i - 1], id);
        if (discrete) assert(Number.isInteger(x), id);
        assert(trial.read(x).every(Number.isFinite), id + " " + x);
      }
    }
    const csv = toCsv(id, initial, baseline).trim().split("\r\n");
    assert.equal(csv.length, positions(id, run(id), run(id, baseline)).length + 1, id);
    assert(csv.every(row => row.split(",").length === 1 + 2 * (4 + controls.length)), id);
    assert(!csv.some(row => /NaN|Infinity|undefined/.test(row)), id);
  }
});

test("the measurement table distinguishes weak conduction from an open circuit", () => {
  const weak = run("conductivity", {material: 2, area: 1, gap: 5});
  const disconnected = run("conductivity", {material: 4});
  for (const i of [0, 1, 3]) {
    assert(+formatted(weak.quantities[i], weak.read(1)[i], 1) > 0);
    assert.equal(formatted(disconnected.quantities[i], disconnected.read(1)[i], 1), "0.000");
  }
});

test("displacement is read at the selected resolution and density requires a measurable, fully immersed sample", () => {
  const water = run("density", {metal: 0, edge: 2, water: 40, scale: 2});
  assert.deepEqual(water.read(100), [8, 48, 71.68, 8.96]);
  assert.equal(formatted(water.quantities[3], 0, 90), "—");
  const coarse = run("density", {edge: 1, scale: 3, water: 25});
  assert.equal(formatted(coarse.quantities[3], 0, 100), "—");
  const adc = run("sampling", {rate: 8, frequency: 2, amplitude: 2, bits: 3});
  close(adc.read(0.125)[0], 2);
  close(adc.read(0.125)[1], 1.75);
  close(adc.read(0.2499)[1], 1.75);
  assert.equal(adc.read(0.25)[3], 3);
  const spectra = run("spectrum", {element: 1, source: 3, sigma: 0.1});
  for (const x of wavelengths[1]) {
    close(spectra.read(x)[0], 0.13);
    assert.deepEqual(spectra.read(x).slice(1), [1, x, 0]);
  }
  const sample = run("conductivity", {material: 0, area: 3, gap: 1}).read(6);
  close(sample[0] * 0.05 + sample[2], 6);
  close(sample[0] ** 2 * 0.05, sample[1]);
  assert.equal(run("conductivity", {material: 3}).read(6)[0], 0);
});

test("arrival times and momentum changes are invariant under horizontal speed or time scaling", () => {
  const quake = run("quake", {distance: 60, depth: 25, pSpeed: 6.5, sSpeed: 3.25});
  assert.deepEqual(quake.events.map(e => e.at), [10, 20]);
  assert.equal(quake.read(10)[3], 10);
  const launch = run("fall", {height: 5, speed: 4, gravity: 10});
  const drop = run("fall", {height: 5, speed: 0, gravity: 10});
  assert.deepEqual(launch.read(2), [0, 4, 10, 1]);
  assert.deepEqual(drop.read(2), [0, 0, 10, 1]);
  for (const t of positions("fall", launch)) assert.equal(launch.read(t)[0], drop.read(t)[0]);
  const collide = (contact: number) => run("impact", {contact, speed: 4, mass: 2, rebound: 0.5});
  for (const contact of [10, 60, 120]) {
    const trial = collide(contact);
    const [, impulse, speed] = trial.read(30 + contact);
    close(impulse, 12);
    close(speed, -2);
    close(trial.read(30 + contact / 2)[0] * 2 / Math.PI * contact / 1000, impulse);
  }
});

test("osmotic transfer conserves volume and solute, and substrate and population fractions balance", () => {
  const [a, b, c, d] = run("osmosis", {left: 1, right: 6}).read(30);
  close(a + b, 120);
  close(a * c, 60);
  close(b * d, 360);
  assert(b > a);
  assert.deepEqual(run("osmosis", {left: 1, right: 6, permeability: 0}).read(30), [60, 60, 1, 6]);
  const enzyme = run("enzyme", {match: 0, catalyst: 2, substrate: 80});
  close(enzyme.read(enzyme.events[1].at)[3], 50);
  const [before, after] = enzyme.read(40);
  close(before + after, 80);
  assert.equal(run("enzyme", {match: 1}).read(40)[3], 0);
  const [dark, light] = run("selection", {bark: 1, pressure: 35, initial: 35}).read(10);
  close(dark + light, 100);
  assert(dark > 35);
  const steady = run("population", {rabbits: 60, foxes: 12, growth: 24});
  close(steady.read(72)[0], 60);
  close(steady.read(72)[1], 12);
});

test("redox atom counts, equivalence and energy changes are internally consistent", () => {
  assert.deepEqual(run("redox", {plate: 1, ion: 0, ions: 8}).read(8), [8, 0, 0, 0]);
  assert.deepEqual(run("redox", {plate: 1, ion: 1, ions: 8}).read(6), [0, 8, 4, 8]);
  const mix = run("neutral", {acid: 0.5, base: 0.25, initial: 20, loss: 0});
  const x = neutralPoint(0.5, 0.25), [peak, excess, water, energy] = mix.read(x);
  assert.equal(excess, 0);
  close(water, 50 / 6);
  close(energy, water * 57);
  close(peak, 20 + energy / (4.18 * 50));
  assert(peak > mix.read(x - 1)[0] && peak > mix.read(x + 1)[0]);
  const heat = run("heat", {direction: 0, energy: 3, leak: 36}).read(75);
  const cool = run("heat", {direction: 1, energy: 3, leak: 36}).read(75);
  close(heat[0] + cool[0], 40);
  close(heat[1] + heat[3], 3000 * (1 - Math.exp(-3)));
});

test("flux derivative drives the current, and irradiation, conversion and timed loads balance", () => {
  const trial = run("induction", {stack: 1, turns: 100, pole: 0});
  const [entry, middle, exit] = trial.events.map(e => e.at);
  assert(trial.read(entry)[0] < 0 && trial.read(exit)[0] > 0);
  close(trial.read(middle)[0], 0);
  const dt = 1e-7;
  close(trial.read(entry)[2], -0.1 * (trial.read(entry + dt)[1] - trial.read(entry - dt)[1]) / (2 * dt), 1e-5);
  close(trial.read(entry)[0] * -4, run("induction", {stack: 2, turns: 200, pole: 1}).read(entry)[0]);
  const climate = run("climate", {solar: 340, albedo: 30});
  const [temp, net, emitted, equilibrium] = climate.read(60);
  close(net + emitted, 238);
  close(temp, equilibrium, 0.001);
  const [solar, wind, solarLoss, windLoss] = run("power", {sun: 5, wind: 7}).read(8);
  close(solar + solarLoss, 40);
  close(wind + windLoss, 56);
  const lamp = run("light", {interval: 55, power: 70, cloud: 90, threshold: 300});
  close(lamp.read(24)[1], 70 * 24);
  close(lamp.read(24)[3], 24);
});
