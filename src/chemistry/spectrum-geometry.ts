import type {SpectrumMark} from "./spectrum-types.js";

export function spectrumLayout(m: SpectrumMark) {
  const {min, max, width, rows} = m;
  if (max <= min) throw new RangeError("The spectral range needs a positive span");
  const check = (items: {id: string}[]) => {
    if (new Set(items.map((it) => it.id)).size !== items.length) throw new TypeError("Duplicate spectrum ID");
  };
  const refs = m.references ?? [];
  check(rows);
  check(refs);
  const top = Math.min(...rows.map((r) => r.y)),
    bottom = Math.max(...rows.map((r) => r.y + r.height));
  const x = (at: number) => {
    if (at < min || at > max) throw new RangeError("Wavelength outside the spectral range: " + at);
    return ((at - min) / (max - min)) * width;
  };
  const value = (at: number | string) => {
    if (typeof at === "number") return at;
    const ref = refs.find((r) => r.id === at);
    if (!ref) throw new TypeError("Unknown reference wavelength: " + at);
    return ref.at;
  };
  const sections = rows.map((r) => {
    check(r.lines);
    const y = r.y + r.height / 2;
    const lines = r.lines.map((l) => {
      const at = value(l.at),
        position = x(at);
      const sep = l.separation;
      const ref = sep ? value(sep.reference) : undefined;
      const delta = ref === undefined ? undefined : at - ref;
      const measure =
        ref === undefined ? undefined : {x: (x(ref) + position) / 2, ref: x(ref), y: y + (sep?.dy ?? 0), delta: delta!};
      return {at, x: position, y, measure};
    });
    const locate = (id: string) => {
      const line = lines[r.lines.findIndex((l) => l.id === id)];
      if (!line) throw new TypeError("Unknown spectral line: " + id);
      return line.x;
    };
    const brackets = (r.ranges ?? []).map((q) => {
      const a = locate(q.from),
        b = locate(q.to);
      return {a, b, x: (a + b) / 2, y: r.y - (q.height ?? (m.fontSize ?? 26) * 0.8)};
    });
    return {y, lines, brackets};
  });
  return {top, bottom, sections, references: refs.map((r) => x(r.at)), x, value};
}
export function shiftWavelength(m: SpectrumMark, at: number, dx: number, keyboard = false) {
  const span = m.max - m.min;
  const step = m.step ?? span / m.width;
  const raw = at + dx * (keyboard ? step : span / m.width);
  const next = m.step && !keyboard ? m.min + Math.round((raw - m.min) / step) * step : raw;
  return Math.max(m.min, Math.min(m.max, Number(next.toPrecision(12))));
}

export function separationLabel(text: string, delta: number) {
  return text === "auto" ? String(Number(Math.abs(delta).toPrecision(7))) : text;
}
