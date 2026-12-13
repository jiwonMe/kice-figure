import type {IonFrame} from "./chemistry-types.js";
import {ionBounds} from "./chemistry-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";

export function ionFrame(ion: IonFrame, bounds: Parameters<typeof ionBounds>[0], size: number, strokeWidth: number) {
  const p = new DiagramPainter(strokeWidth);
  const {left, right, top, bottom} = ionBounds(bounds, ion, size);
  if (ion.brackets !== false) {
    const lip = ion.lip ?? size * 0.27;
    for (const [x, sign] of [
      [left, 1],
      [right, -1],
    ])
      p.path(`M${x + sign * lip},${top}H${x}V${bottom}h${sign * lip}`);
  }
  const {charge: q, label} = ion,
    fs = ion.fontSize ?? size;
  const sign = q === 0 ? "" : (Math.abs(q) === 1 ? "" : Math.abs(q)) + (q < 0 ? "−" : "+");
  if (sign) p.text(right + fs * 0.12, top, sign, {fontSize: fs, align: "left"});
  if (label) {
    const t = label.text + (sign ? "^{" + sign + "}" : "");
    p.text((left + right) / 2, bottom + (label.gap ?? size * 0.95), t, {fontSize: label.fontSize ?? size}, label);
  }
  return p.marks;
}
