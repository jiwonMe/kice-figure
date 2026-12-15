import {approach, duration, maxHz, type RoadInput, type Suspension, type SuspensionLabMark} from "./types.js";

const tau = 2 * Math.PI;
export const sampleRate = 1000;
const dt = 1 / sampleRate;
const count = duration * sampleRate + 1;
const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));

// Use the same spatial phase for the drawing and the analytical road velocity.
function phase({road, lengthM, gapM}: RoadInput, distance: number) {
  let offset = distance - approach;
  if (offset < 0 || road === "flat") return 0;
  if (road === "double" && offset >= lengthM + gapM) offset -= lengthM + gapM;
  if (road !== "wave" && offset >= lengthM) return 0;
  return tau * offset / lengthM;
}

/** A raised cosine joins the flat road at zero height and slope. Returns mm. */
export function roadHeight(road: RoadInput, distance: number) {
  return (road.road === "dip" ? -1 : 1) * road.heightMm * (1 - Math.cos(phase(road, distance))) / 2;
}

export function excitation(road: RoadInput) {
  const speed = road.speed / 3.6;
  const start = speed && road.road !== "flat" ? approach / speed : Infinity;
  const length = road.road === "double" ? 2 * road.lengthM + road.gapM : road.lengthM;
  const end = road.road === "wave" || !speed ? Infinity : start + length / speed;
  return {start, end, speed};
}

export function vibration({mass, stiffness, dampingRatio}: Suspension) {
  const k = 1000 * stiffness;
  return {
    naturalHz: Math.sqrt(k / mass) / tau,
    damping: 2 * dampingRatio * Math.sqrt(mass * k) / 1000, // kN·s/m
  };
}

/** Magnitudes of X/Y and (X-Y)/Y for sinusoidal base displacement Y. */
export function transfer(v: Suspension, hz: number) {
  const r = hz / vibration(v).naturalHz, damping = 2 * v.dampingRatio * r;
  const denominator = Math.hypot(1 - r * r, damping);
  return {body: Math.hypot(1, damping) / denominator, relative: r * r / denominator};
}

export interface Series {
  acceleration: Float64Array; // m/s²
  stroke: Float64Array; // signed body minus road displacement, mm
  body: Float64Array; // mm
  peak: number;
  peakTime: number;
  travel: number;
  rms?: number;
  naturalHz: number;
  damping: number;
}

/** RK4 about static equilibrium. The tire follows the prescribed input;
 * only the sprung mass is dynamic. Use the analytical road velocity even
 * at the first sample of a bump. Playback never drives the integrator. */
export function simulate(road: RoadInput, vehicle: Suspension): Series {
  const {speed, end} = excitation(road);
  const k = 1000 * vehicle.stiffness / vehicle.mass;
  const properties = vibration(vehicle);
  const c = 1000 * properties.damping / vehicle.mass;
  const amplitude = (road.road === "dip" ? -1 : 1) * road.heightMm / 2000;
  const omega = tau * speed / road.lengthM;
  function force(t: number) {
    const angle = phase(road, t * speed);
    if (!angle) return 0;
    return amplitude * (k * (1 - Math.cos(angle)) + c * omega * Math.sin(angle));
  }
  const acceleration = new Float64Array(count), stroke = new Float64Array(count), body = new Float64Array(count);
  let x = 0, v = 0, peak = 0, peakTime = 0, travel = 0;
  let f = force(0);
  for (let i = 0; i < count; i++) {
    const t = i * dt;
    const a = f - c * v - k * x;
    acceleration[i] = a;
    body[i] = x * 1000;
    stroke[i] = body[i] - roadHeight(road, t * speed);
    if (Math.abs(a) > peak) {
      peak = Math.abs(a);
      peakTime = t;
    }
    travel = Math.max(travel, Math.abs(stroke[i]));
    if (i === count - 1) break;
    const mid = force(t + dt / 2);
    const v2 = v + a * dt / 2, a2 = mid - c * v2 - k * (x + v * dt / 2);
    const v3 = v + a2 * dt / 2, a3 = mid - c * v3 - k * (x + v2 * dt / 2);
    f = force((i + 1) * dt);
    const v4 = v + a3 * dt, a4 = f - c * v4 - k * (x + v3 * dt);
    x += dt / 6 * (v + 2 * v2 + 2 * v3 + v4);
    v += dt / 6 * (a + 2 * a2 + 2 * a3 + a4);
  }

  // No artificial zero padding when the vehicle hasn't cleared the bump.
  const continuous = road.road === "wave" || road.road === "flat";
  const start = continuous ? 0 : end, span = continuous ? duration : 3;
  let rms: number | undefined;
  if (start + span <= duration) {
    const n = span * sampleRate;
    let sum = 0;
    for (let i = 0; i <= n; i++) {
      const a = sample(acceleration, start + i * dt);
      sum += a * a * (i === 0 || i === n ? 0.5 : 1);
    }
    rms = Math.sqrt(sum / n);
  }
  return {acceleration, stroke, body, peak, peakTime, travel, rms, ...properties};
}

export function sample(values: Float64Array, time: number) {
  const index = clamp(time * sampleRate, values.length - 1);
  const i = Math.floor(index);
  return values[i] + ((values[i + 1] ?? values[i]) - values[i]) * (index - i);
}

export function experiment(m: SuspensionLabMark) {
  const current = simulate(m, m);
  const reference = m.compare ? simulate(m, m.reference) : undefined;
  return {current, reference};
}
export type Experiment = ReturnType<typeof experiment>;

export function frame(m: RoadInput, result: Series, t: number) {
  const time = clamp(t, duration);
  const distance = time * m.speed / 3.6;
  const road = roadHeight(m, distance), body = sample(result.body, time);
  return {time, distance, road, body, stroke: body - road, acceleration: sample(result.acceleration, time)};
}

export function fixed(n: number, digits = 2) {
  if (n === Infinity) return "∞"; // undamped steady state at resonance
  return (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits);
}

export function responseCSV(m: SuspensionLabMark, result: Experiment) {
  const {current, reference} = result;
  const rows: string[] = [];
  const cols = (header: string[], compared: string[]) => [...header, ...(reference ? compared : [])].join(",");
  if (m.view === "frequency") {
    rows.push(cols(["주파수(Hz)", "차체 전달률", "상대 변위비"], ["기준 차체 전달률", "기준 상대 변위비"]));
    for (let i = 0; i <= maxHz * 100; i++) {
      const hz = i / 100;
      const values = (v: Suspension) => {
        const a = transfer(v, hz);
        return [fixed(a.body, 6), fixed(a.relative, 6)];
      };
      rows.push(cols([fixed(hz), ...values(m)], values(m.reference)));
    }
  } else {
    rows.push(cols(["시간(s)", "거리(m)", "노면(mm)", "차체(mm)", "차체 가속도(m/s²)", "상대 변위(mm)"],
      ["기준 차체(mm)", "기준 차체 가속도(m/s²)", "기준 상대 변위(mm)"]));
    for (let i = 0; i < count; i++) {
      const t = i * dt, d = t * m.speed / 3.6;
      const values = (v: Series) => [v.body[i], v.acceleration[i], v.stroke[i]].map(n => fixed(n, 6));
      rows.push(cols([fixed(t, 3), fixed(d, 6), fixed(roadHeight(m, d), 6), ...values(current)],
        reference ? values(reference) : []));
    }
  }
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}
