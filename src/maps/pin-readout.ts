import {captionFace, lineStep} from "./caption-style.js";
import {printLabelWidth} from "../print/typography.js";
import type {MapObject} from "./map-places.js";
import type {MapPin} from "./world-types.js";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {MapItem, MapBox} from "./map-labels.js";
import {mapCardLayout} from "./coordinate-label.js";

export const readoutText = (p: MapPin) => p.readout?.text ?? (p.value === undefined ? "—" : String(p.value));
/** Coordinates relative to the site title, not to the data point. */
export function readoutLayout(pin: MapPin, fs: number) {
  const r = pin.readout;
  if (!r) return;
  const text = readoutText(pin);
  const fontSize = r.fontSize ?? fs * 0.78;
  const lines = text.split(/\r?\n/);
  const leading = fontSize * 1.13;
  const width = Math.max(
    r.width ?? fs * 1.6,
    ...lines.map((line) => printLabelWidth(line, fontSize, "kice:math") + fontSize * 0.44),
  );
  const height = Math.max(r.height ?? 0, fontSize * 1.1 + (lines.length - 1) * leading);
  let offset = 0;
  if (pin.card) offset = mapCardLayout(pin.card, pin.label, fs, pin).height / 2;
  else if (pin.label) {
    const a = ((pin.labelAngle ?? 0) * Math.PI) / 180;
    const rows = pin.label.split("\n");
    const wide = Math.max(...rows.map((row) => printLabelWidth(row, fs, captionFace(pin) ?? "kice:math")));
    offset =
      Math.abs(Math.cos(a)) * (fs * 0.46 + (lineStep(pin, fs) * (rows.length - 1)) / 2) +
      (Math.abs(Math.sin(a)) * wide) / 2;
  }
  const x = r.dx ?? 0,
    y = (pin.card || pin.label ? (r.above ? -1 : 1) * (offset + fs * 0.065 + height / 2) : 0) + (r.dy ?? 0);
  return {x, y, width, height, lines, text, leading, fontSize};
}

export function readoutBox(q: MapItem): MapBox | undefined {
  const l = q.pin && readoutLayout(q.pin, q.size);
  if (!l) return;
  return {x: q.x + q.dx + l.x - l.width / 2, y: q.y + q.dy + l.y - l.height / 2, width: l.width, height: l.height};
}
export function paintReadout(p: DiagramPainter, pin: MapPin, x: number, y: number, fs: number) {
  const r = pin.readout;
  const l = readoutLayout(pin, fs);
  if (!l || !r) return;
  x += l.x;
  y += l.y;
  p.rect(
    x - l.width / 2,
    y - l.height / 2,
    l.width,
    l.height,
    r.strokeWidth ?? fs * 0.042,
    r.fill ?? "white",
    r.stroke ?? "#111111",
  );
  const start = y - ((l.lines.length - 1) * l.leading) / 2;
  for (const [j, line] of l.lines.entries()) {
    p.text(
      x,
      start + j * l.leading,
      line,
      {fontSize: l.fontSize, font: "kice:math", fill: pin.labelFill ?? "#111111"},
      r,
      "text",
    );
  }
}

/** Pick a side only on insertion. The box must not jump to the other
 * side halfway through a drag or when an editor adjusts the label. */
export function withReadout(p: MapPin) {
  return p.readout ?? ((p.dy ?? -18) < -Math.abs(p.dx ?? 0) ? {above: true} : {});
}
export function showReadouts(m: MapObject, ids: string[], show: boolean): MapObject {
  if (!m.pins) return m;
  const sites = new Set(ids);
  return {
    ...m,
    pins: m.pins.map((p, i) => (sites.has("pin:" + i) ? {...p, readout: show ? withReadout(p) : undefined} : p)),
  };
}

export function moveReadout(pin: MapPin, dx: number, dy: number, shift: boolean, reset: boolean): MapPin {
  const r = pin.readout;
  if (!r) return pin;
  const horizontal = !shift || Math.abs(dx) >= Math.abs(dy);
  const vertical = !shift || !horizontal;
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    ...pin,
    readout: {
      ...r,
      dx: reset ? undefined : round((r.dx ?? 0) + (horizontal ? dx : 0)),
      dy: reset ? undefined : round((r.dy ?? 0) + (vertical ? dy : 0)),
    },
  };
}
