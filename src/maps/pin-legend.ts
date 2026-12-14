import type {Mark} from "vega";
import {printLabelWidth} from "../print/typography.js";
import {bindText} from "../print/text-source.js";
import type {MapObject} from "./map-places.js";
import {pinScaleEntries} from "./pin-scale.js";

export function pinLegendLayout(m: MapObject) {
  const s = m.pinScale,
    l = s?.legend;
  if (!s || !l) return;
  const fs = l.fontSize ?? (m.fontSize ?? (m.type === "koreaMap" ? 18 : 24)) * 0.74;
  const pad = l.padding ?? fs * 0.45,
    gap = l.gap ?? fs * 0.32,
    spacing = l.spacing ?? fs * 0.28;
  const rows = pinScaleEntries(s);
  const r = Math.max(...rows.map((q) => q.radius));
  // The live map preview may use a system fallback until print faces load.
  const measure = (text: string) =>
    Math.max(
      printLabelWidth(text, fs),
      Array.from(text).reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 1 : /[, .]/.test(c) ? 0.3 : 0.59), 0) * fs,
    );
  const letters = Math.max(...rows.map((t) => measure(t.label)));
  const width = Math.max(
    l.width ?? 0,
    2 * pad + Math.max(r * 2 + gap + letters, measure(l.title ?? ""), measure(l.unit ?? "")),
  );
  const title = l.title ? fs * 1.18 : 0,
    unit = l.unit ? fs * 1.18 : 0;
  let bottom = pad + title + unit + (title || unit ? spacing : 0);
  const centers = rows.map((t) => {
    const half = Math.max(t.radius, fs * 0.56);
    const v = bottom + half;
    bottom += 2 * half + spacing;
    return v;
  });
  const height = bottom - spacing + pad;
  const x = l.x ?? Math.max(0, m.width - width),
    y = l.y ?? Math.max(0, m.height - height);
  const entries = rows.map((q, i) => ({...q, x: x + pad + r, y: y + centers[i], left: x + pad + 2 * r + gap}));
  return {
    x,
    y,
    width,
    height,
    pad,
    fs,
    entries,
    title: y + pad + title * 0.5,
    unit: y + pad + title + unit * 0.5,
    sw: l.strokeWidth ?? fs * 0.052,
  };
}
const val = <const T>(value: T) => ({value});
export function pinLegendMarks(m: MapObject) {
  const out: Mark[] = [];
  const k = pinLegendLayout(m),
    s = m.pinScale,
    l = s?.legend;
  if (!s || !l || !k) return out;
  const {x, y, width, height, sw, fs, entries} = k;
  const ink = val(m.stroke ?? "#111111");
  if (l.frame !== false)
    out.push({
      type: "rect",
      encode: {
        update: {
          x: val(x),
          y: val(y),
          width: val(width),
          height: val(height),
          fill: val("#ffffff"),
          stroke: ink,
          strokeWidth: val(sw),
        },
      },
    });
  function text(
    x: number,
    y: number,
    label: string,
    align: "left" | "center" | "right",
    owner?: object,
    key = "label",
  ) {
    const idx = out.length;
    out.push({
      type: "text",
      encode: {
        update: {
          x: val(x),
          y: val(y),
          align: val(align),
          baseline: val("middle"),
          fill: ink,
          font: val("kice:gothic"),
          fontSize: val(fs),
          text: val(label),
        },
      },
    });
    if (owner) bindText(out, idx, owner, key);
  }
  if (l.title) text(x + width / 2, k.title, l.title, "center", l, "title");
  if (l.unit) text(x + width - k.pad, k.unit, l.unit, "right", l, "unit");
  for (const e of entries) {
    out.push({
      type: "symbol",
      encode: {
        update: {
          shape: val("circle"),
          x: val(e.x),
          y: val(e.y),
          fill: val(e.fill),
          stroke: ink,
          strokeWidth: val(e.strokeWidth),
          size: val(4 * e.radius ** 2),
        },
      },
    });
    text(e.left, e.y, e.label, "left", s.mode === "bands" && e.index !== undefined ? s.bands[e.index] : undefined);
  }
  return out;
}
