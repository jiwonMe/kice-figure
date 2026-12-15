import test from "node:test";
import assert from "node:assert/strict";
import {
  excitation, experiment, frame, responseCSV, roadHeight, sampleRate, simulate, transfer, vibration,
} from "../../../src/physics/suspension/model.js";
import {approach, duration, makeLab, type SuspensionLabMark} from "../../../src/physics/suspension/types.js";
import {curves, curvePath, domain} from "../../../src/physics/suspension/plots.js";

function near(actual: number, expected: number, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + " differs from " + expected);
}
const lab = makeLab(330, 176.5);
const response = (patch: Partial<SuspensionLabMark> = {}) => {
  const m = {...lab, ...patch};
  return simulate(m, m);
};

test("the example starts at rest, then the front contact meets the raised cosine 6 m away", () => {
  const {start, end} = excitation(lab);
  near(start, 0.72);
  near(end, 0.84);
  const series = response();
  assert.equal(series.body.length, sampleRate * duration + 1);
  assert.ok(series.acceleration.slice(0, 720).every(a => a === 0));
  const mid = frame(lab, series, (start + end) / 2);
  near(mid.distance, 6.5);
  near(mid.road, 30);
  near(mid.stroke, mid.body - 30);
  near(series.naturalHz, 1.40, 0.0005);
  near(series.damping, 1.45, 0.0005);
  near(series.peak, 4.291, 0.0005);
  near(series.peakTime, 0.754);
  near(series.rms!, 0.222, 0.0005);
  near(series.travel, 25.597, 0.0005);
});

test("independent ζ, sprung mass and stiffness give the right damping and harmonic gains", () => {
  const v = {mass: 200, stiffness: 20, dampingRatio: 0.5};
  const {naturalHz, damping} = vibration(v);
  near(naturalHz, 10 / (2 * Math.PI));
  near(damping, 2);
  near(vibration({...v, mass: 400}).damping, Math.sqrt(2) * damping);
  near(vibration({...v, stiffness: 40}).naturalHz, Math.sqrt(2) * naturalHz);
  near(vibration({...v, dampingRatio: 1}).damping, 4);
  assert.deepEqual(transfer(v, 0), {body: 1, relative: 0});
  const gain = transfer(v, naturalHz);
  near(gain.body, Math.SQRT2);
  near(gain.relative, 1);
  // Scaling m, k and the coefficient by the same factor preserves the response.
  const a = response(v), b = response({...v, mass: 400, stiffness: 40});
  near(a.peak, b.peak);
  near(a.travel, b.travel);
  near(a.rms!, b.rms!);
  assert.notEqual(response({...v, mass: 400}).peak, a.peak);
  assert.notEqual(response({...v, stiffness: 40}).peak, a.peak);
  assert.notEqual(response({...v, dampingRatio: 1.4}).peak, a.peak);
});

test("sampling, road height, the second impact and the three-second RMS all use the same spatial gap", () => {
  const double = {...lab, road: "double" as const, gapM: 3.5};
  const {start, end, speed} = excitation(double);
  near(end, (approach + 2 * double.lengthM + double.gapM) / speed);
  near(roadHeight(double, 6.5), 30);
  near(roadHeight(double, 8), 0);
  near(roadHeight(double, 11), 30);
  near(roadHeight(double, 11.5), 0);
  near(roadHeight({...double, gapM: 0}, 7.5), 30);
  const a = response(), b = response(double);
  const lag = Math.round((double.gapM + double.lengthM) * sampleRate / speed);
  for (let i = Math.round(start * sampleRate); i < b.body.length; i += 7) {
    near(b.body[i], a.body[i] + a.body[i - lag], 1e-7);
  }
  assert.ok(b.rms! > 0);
  assert.equal(response({...double, speed: 5}).rms, undefined);
  assert.equal(response({speed: 1}).rms, undefined);
  assert.equal(response({speed: 0}).peak, 0);
  assert.equal(response({speed: 0}).rms, undefined);
  assert.equal(response({road: "flat"}).rms, 0);
  assert.equal(response({road: "flat"}).travel, 0);
});

test("a depression mirrors a hump, height scales the motion and continuous corrugations can excite resonance", () => {
  const a = response(), b = response({road: "dip"}), c = response({heightMm: 60});
  for (let i = 0; i < a.acceleration.length; i += 13) {
    near(a.acceleration[i], -b.acceleration[i]);
    near(a.stroke[i], -b.stroke[i]);
    near(c.body[i], 2 * a.body[i]);
  }
  const speed = a.naturalHz * 3.6 * 4;
  const wave = {...lab, road: "wave" as const, lengthM: 4, speed};
  const undamped = response({...wave, dampingRatio: 0});
  assert.ok(undamped.travel > 2 * response(wave).travel);
  assert.ok(Number.isFinite(undamped.rms!));
  const extreme = response({mass: 150, stiffness: 55, dampingRatio: 1.5, speed: 60, heightMm: 70, lengthM: 0.5});
  assert.ok(extreme.acceleration.every(Number.isFinite));
});

test("comparison is a second run on the same road, and CSV rows agree with the cursor", () => {
  const m = {...lab, heightMm: 50, lengthM: 2, speed: 40};
  const result = experiment(m);
  near(result.reference!.peak, simulate(m, m.reference).peak);
  const csv = responseCSV(m, result);
  assert.ok(csv.startsWith("\uFEFF시간(s)"));
  const rows = csv.trim().split("\r\n");
  assert.equal(rows.length, 8002);
  const [t, distance, road, body, a, stroke, ...reference] = rows[701].split(",").map(Number);
  const cursor = frame(m, result.current, t);
  near(t, 0.7);
  near(distance, cursor.distance, 1e-6);
  near(road, cursor.road, 1e-6);
  near(body, cursor.body, 1e-6);
  near(a, cursor.acceleration, 1e-6);
  near(stroke, cursor.stroke, 1e-6);
  assert.equal(reference.length, 3);
  const single = {...m, compare: false, view: "frequency" as const};
  const run = experiment(single);
  assert.equal(run.reference, undefined);
  const freq = responseCSV(single, run).trim().split("\r\n");
  assert.equal(freq.length, 1002);
  assert.equal(freq[1], "0.00,1.000000,0.000000");
  assert.equal(freq.at(-1)!.split(",")[0], "10.00");
});

test("plot reduction preserves impact peaks and breaks the line at an undamped singularity", () => {
  const m = {...lab, speed: 60, lengthM: 0.5, compare: false};
  const result = experiment(m);
  const [acc] = curves(m, result);
  const path = curvePath(acc, domain(m), 32, 200);
  const y = path.split(/[ML]/).slice(1).map(p => +p.split(",")[1]);
  near(Math.max(...y.map(v => Math.abs(v - 100))) * acc.hi / 100, result.current.peak, 0.001);
  const freq = {...m, dampingRatio: 0, view: "frequency" as const};
  assert.equal(transfer(freq, vibration(freq).naturalHz).body, Infinity);
  for (const c of curves(freq, experiment(freq))) {
    const d = curvePath(c, domain(freq), 960, 100);
    assert.equal(c.clipped, true);
    assert.equal(d.match(/M/g)?.length, 2);
    assert.doesNotMatch(d, /Infinity|NaN/);
  }
});
