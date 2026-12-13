import type {PeriodicTrace, SignalKnot} from "./signal-types.js";

export const maxCycles = 256;
const pi = Math.PI;

/** A short peak followed by recovery. Its four Hermite nodes repeat every cycle. */
const pulse = [
  [0, 1, 0],
  [0.135, 0, 0],
  [0.81, 0.14, 0.5],
  [0.93, 0.32, 2.6],
  [1, 1, 0],
];
function pulseValue(t: number) {
  const i = pulse.findIndex((p) => p[0] > t);
  const [a, u, p] = pulse[i - 1],
    [b, v, q] = pulse[i];
  const h = b - a,
    r = (t - a) / h;
  const c = 3 * (v - u) - h * (2 * p + q),
    d = 2 * (u - v) + h * (p + q);
  return {value: u + r * (p * h + r * (c + r * d)), slope: p + (r * (2 * c + 3 * r * d)) / h};
}

export function waveGeometry(s: PeriodicTrace) {
  const {start, end, crest, amplitude, period, offset = 0, decay = 0, waveform = "cosine", taper} = s;
  const span = end - start;
  if (!(span > 0 && period > 0 && amplitude >= 0))
    throw new RangeError("Wave needs a positive span and period and nonnegative amplitude");
  if (span / period > maxCycles + 1e-9) throw new RangeError("Too many wave periods");
  if (Math.abs(decay * span) > 40 + 1e-9) throw new RangeError("Wave envelope too steep");
  const phase = (x: number) => (x - crest) / period;
  const envelope = (x: number) => Math.exp(-decay * (x - start)) * (taper ? Math.sin((pi * (x - start)) / span) : 1);
  const height = (x: number) => amplitude * envelope(x);
  function unit(x: number, side = 1) {
    const t = phase(x),
      r = t - Math.floor(t);
    if (waveform === "pulse") return pulseValue(r === 1 ? 0 : r);
    if (waveform === "rectified") {
      if (Math.abs(r - 0.5) < 1e-10) return {value: 0, slope: pi * side};
      const u = pi * (r > 0.5 ? r - 1 : r);
      return {value: Math.cos(u), slope: -pi * Math.sin(u)};
    }
    return {value: Math.cos(2 * pi * r), slope: -2 * pi * Math.sin(2 * pi * r)};
  }
  const value = (x: number) => offset + height(x) * unit(x).value;
  const slope = (x: number, side = 1) => {
    const w = unit(x, side),
      h = height(x);
    const fade = taper
      ? ((amplitude * Math.exp(-decay * (x - start)) * pi) / span) * Math.cos((pi * (x - start)) / span)
      : 0;
    return (h * w.slope) / period + (fade - decay * h) * w.value;
  };
  const probes: SignalKnot[] = (s.probes ?? []).map(({at, ...style}) => {
    const x = start + span * at;
    return {...style, x, y: value(x)};
  });
  const steps = Math.max(taper ? 8 : 2, Math.ceil((12 * span) / period), Math.ceil(Math.abs(decay * span) * 2));
  const xs = new Set(Array.from({length: steps + 1}, (_, i) => (i === steps ? end : start + (span * i) / steps)));
  // Include non-smooth corners and motif boundaries exactly. Iterate over a
  // bounded number of periods even if the phase is very far from the window.
  const breaks = waveform === "rectified" ? [0.5] : waveform === "pulse" ? pulse.slice(1).map((p) => p[0]) : [];
  const first = Math.floor(phase(start));
  for (let i = 0; i <= Math.ceil(span / period); i++)
    for (const f of breaks) {
      const x = crest + (first + i + f) * period;
      if (x > start && x < end) xs.add(x);
    }
  const positions = [...xs].sort((a, b) => a - b).filter((x, i, a) => !i || x === end || x - a[i - 1] > span * 1e-12);
  // Endpoint derivatives reproduce the same shape when a wave becomes a curve.
  const knots: SignalKnot[] = positions.map((x, i) => {
    const a = (positions[i - 1] - x) / 3,
      b = (positions[i + 1] - x) / 3;
    const left = slope(x, -1),
      right = slope(x, 1);
    return {
      x,
      y: value(x),
      smooth: left === right,
      ...(i && {in: {x: a, y: a * left}}),
      ...(i + 1 < positions.length && {out: {x: b, y: b * right}}),
    };
  });
  return {knots, probes, height, value, slope, envelope};
}
