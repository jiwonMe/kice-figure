import {fractionsInLabel} from "../print/label-format.js";
import type {DiagramPainter} from "./diagram.js";
import {printLabelWidth} from "../print/typography.js";

function mathFragment(p: DiagramPainter, x: number, y: number, text: string, size: number) {
  // A font's bare radical is a construction glyph. Add its vinculum here,
  // aligned with the radicand, including when it sits inside a fraction.
  const root = /√(\d+)/u.exec(text);
  if (!root) return p.text(x, y, text, {fontSize: size});
  const left = text.slice(0, root.index),
    right = text.slice(root.index + root[0].length);
  const width = (s: string) => printLabelWidth(s, size);
  const a = width(left),
    b = width(right),
    n = width(root[1]),
    w = size * 0.71;
  const start = x + (a - b - n - w) / 2;
  p.text(start, y, left, {align: "right", fontSize: size});
  p.path(
    "M" +
      start +
      "," +
      (y + size * 0.05) +
      "l" +
      [0.12 * size, -0.07 * size] +
      " " +
      [0.2 * size, 0.4 * size] +
      " " +
      [0.33 * size, -0.97 * size] +
      "h" +
      (n + size * 0.1),
    size * 0.05,
  );
  p.text(start + w + n / 2, y, root[1], {fontSize: size});
  p.text(start + w + n, y, right.trim(), {align: "left", fontSize: size});
}

/** Printed extents of a label, following the same branches as diagramText. */
export function diagramTextSize(text: string, size: number, leading = size * 1.24) {
  const fragment = (s: string) =>
    (s ? printLabelWidth(s.replace(/√(?=\d)/u, ""), size) : 0) + (/√\d/u.test(s) ? size * 0.71 : 0);
  const lines = text.split("\n");
  let width = 0,
    height = 0;
  for (const line of lines) {
    const vector = /^\\vec\{([^{}]+)\}$/u.exec(line)?.[1];
    const fractions = [...line.matchAll(fractionsInLabel())];
    let w = fragment(vector ?? line.replace(fractionsInLabel(), ""));
    for (const f of fractions) w += Math.max(fragment(f[1]), fragment(f[2])) + size * 0.42;
    width = Math.max(width, w);
    // A radical's bar and raised or lowered scripts reach past the digits.
    const tall = /√\d|[\^_]/u.test(line);
    height = Math.max(height, size * (fractions.length ? (tall ? 2.3 : 1.9) : vector ? 1.35 : tall ? 1.16 : 0.76));
  }
  return {width, height: height + (lines.length - 1) * leading};
}

/** A centred block of editable lines. A fraction stays attached to its surrounding text. */
export function diagramText(
  p: DiagramPainter,
  x: number,
  y: number,
  text: string,
  size: number,
  leading = size * 1.24,
  columnWidth?: number,
  maxWidth = Infinity,
) {
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const cy = y + (i - (lines.length - 1) / 2) * leading;
    if (columnWidth && line.includes("\t")) {
      const [left, ...right] = line.split("\t");
      p.text(x - columnWidth / 2, cy, left, {fontSize: size, align: "left"});
      p.text(x + columnWidth / 2, cy, right.join(" "), {fontSize: size, align: "right"});
      return;
    }
    const vector = /^\\vec\{([^{}]+)\}$/u.exec(line);
    if (vector) {
      const w = Math.max(size * 0.68, printLabelWidth(vector[1], size)),
        ty = cy - size * 0.59;
      p.arrow({x: x - w / 2, y: ty}, {x: x + w / 2, y: ty}, size * 0.032, size * 0.28, size * 0.18);
      mathFragment(p, x, cy, vector[1], size);
      return;
    }
    const fractions = [...line.matchAll(fractionsInLabel())];
    if (fractions.length > 1) {
      const runs: {text: string; denom?: string; width: number}[] = [];
      let start = 0;
      const width = (s: string) => printLabelWidth(s, size);
      for (const f of fractions) {
        const text = line.slice(start, f.index);
        if (text) runs.push({text, width: width(text) + (start ? size * 0.22 : 0)});
        runs.push({text: f[1], denom: f[2], width: Math.max(width(f[1]), width(f[2])) + size * 0.28});
        start = f.index! + f[0].length;
      }
      if (start < line.length) runs.push({text: line.slice(start), width: width(line.slice(start))});
      const total = runs.reduce((s, v) => s + v.width, 0);
      const k = Math.min(1, maxWidth / total);
      let at = x - (total * k) / 2;
      for (const run of runs) {
        const w = run.width * k,
          mid = at + w / 2;
        if (run.denom) {
          p.line(at, cy, at + w, cy, size * k * 0.04);
          mathFragment(p, mid, cy - size * k * 0.57, run.text, size * k);
          mathFragment(p, mid, cy + size * k * 0.57, run.denom, size * k);
        } else mathFragment(p, mid, cy, run.text, size * k);
        at += w;
      }
      return;
    }
    const token = fractions[0];
    if (!token) return mathFragment(p, x, cy, line, size);
    const left = line.slice(0, token.index),
      right = line.slice(token.index + token[0].length);
    const width = (str: string) => printLabelWidth(str, size);
    const gap = size * 0.14;
    const r = Math.max(width(token[1]), width(token[2])) / 2 + gap;
    const a = width(left),
      b = width(right);
    const scale = Math.max(0.1, Math.min(1, (maxWidth - 2 * (r + gap)) / Math.max(a + b, 0.01)));
    const cx = x + ((a - b) * scale + (Number(!!left) - Number(!!right)) * gap) / 2;
    p.text(cx - r - gap, cy, left.trim(), {fontSize: size * scale, align: "right"});
    p.text(cx + r + gap, cy, right.trim(), {fontSize: size * scale, align: "left"});
    p.line(cx - r, cy, cx + r, cy, size * 0.04);
    mathFragment(p, cx, cy - size * 0.57, token[1], size);
    mathFragment(p, cx, cy + size * 0.57, token[2], size);
  });
}
