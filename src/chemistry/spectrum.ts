import type {SpectrumMark} from "./spectrum-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {dimension} from "../graphics/diagram-dimension.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {spectrumLayout, separationLabel} from "./spectrum-geometry.js";

export function spectrum(m: SpectrumMark) {
  const {fontSize: fs = 26, strokeWidth: sw = 1, width} = m;
  const p = new DiagramPainter(sw);
  const {x, top, bottom, references, sections} = spectrumLayout(m);
  m.rows.forEach((row, i) => {
    const dark = row.kind === "emission";
    p.rect(0, row.y, width, row.height, dark ? 0 : sw, dark ? "black" : "white");
    offsetLabel(p, row.label, {x: 0, y: sections[i].y}, fs, -fs * 0.62, 0);
  });
  references.forEach((u, i) => {
    const r = m.references![i];
    p.path("M" + u + "," + top + "V" + bottom, r.strokeWidth ?? 0.9, undefined, "#333", undefined, r.dash ?? [4, 3]);
    if (r.arrow) p.arrow({x: u, y: top - fs}, {x: u, y: top - 1}, 0.96, fs * 0.41, fs * 0.27);
    offsetLabel(p, r.label, {x: u, y: top}, fs, 0, -fs * (r.arrow ? 1.58 : 0.8));
  });
  sections.forEach(({lines, brackets}, i) => {
    const row = m.rows[i],
      dark = row.kind === "emission";
    const edge = row.y + row.height;
    lines.forEach(({x: u, measure}, j) => {
      const l = row.lines[j];
      p.line(u, row.y, u, edge, l.width ?? m.lineWidth ?? 2.5, dark ? "white" : "black");
      offsetLabel(p, l.label, {x: u, y: edge}, fs, 0, fs * 0.8);
      if (l.separation && measure) {
        const {ref, y, delta} = measure,
          {label, headSize} = l.separation;
        dimension(
          p,
          {x: ref, y},
          {x: u, y},
          {
            baseline: y,
            dy: label?.dy ?? 0,
            dx: label?.dx,
            strokeWidth: 0.98,
            headSize,
            label: label && separationLabel(label.text, delta),
            fontSize: label?.fontSize,
          },
          fs,
          label,
        );
      }
    });
    brackets.forEach(({a, b, x: u, y}, j) => {
      p.path("M" + a + "," + (row.y - 6) + "V" + y + "H" + b + "V" + (row.y - 6), 0.89);
      offsetLabel(p, row.ranges![j].label, {x: u, y}, fs, 0, -fs * 0.55);
    });
  });
  for (const t of m.ticks ?? []) {
    const u = x(t.at);
    m.rows.forEach((row) =>
      p.line(
        u,
        row.y + row.height,
        u,
        row.y + row.height - fs * 0.35,
        1.24,
        row.kind === "emission" ? "white" : "black",
      ),
    );
    p.text(u, bottom + fs * 0.57, t.text ?? String(t.at), {fontSize: fs}, t);
  }
  offsetLabel(p, m.title, {x: width / 2, y: bottom}, fs, 0, fs * (m.ticks ? 1.74 : 0.8));
  p.annotate(m.annotations, 1);
  return p.group(m);
}
