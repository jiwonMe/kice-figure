import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {crystalLayout} from "./crystal-geometry.js";
import {ball} from "../apparatus/ball.js";
import type {CrystalCellMark} from "./crystal-types.js";

export function crystalCell(m: CrystalCellMark) {
  const {fs, sw, sections, lines, sites, dimensions, labels} = crystalLayout(m);
  const p = new DiagramPainter(sw);
  for (const {q, path, disks} of sections) {
    if (q.fill) p.path(path, 0, q.fill);
    if (disks) p.path(disks, 0, q.disks!.fill ?? "#b1b1b1");
  }
  for (const e of lines) {
    const dashed = e.grid || (e.hidden && m.hidden !== "solid");
    p.path(
      e.d,
      dashed ? (m.hiddenWidth ?? sw * 0.73) : sw,
      undefined,
      "black",
      undefined,
      dashed ? (m.dash ?? [4.3, 3.1]) : undefined,
    );
  }
  for (const {q, path} of sections)
    if (q.strokeWidth !== 0) p.path(path, q.strokeWidth ?? sw, undefined, "black", undefined, q.dash);
  dimensions.forEach(({start, end, mid, bars, label, length}, i) => {
    if (length < 0.0001) return;
    const d = m.dimensions![i],
      w = d.strokeWidth ?? 0.94,
      h = d.headSize ?? fs * 0.42;
    for (const [a, b] of bars) p.line(a.x, a.y, b.x, b.y, w * 0.8);
    p.arrow(start, end, w, h, h * 0.66, true);
    offsetLabel(p, d.label, mid, fs, label.x, label.y);
  });
  // Fractional depth is independent of projected screen y.
  for (const {site: s, center, start, end} of sites.slice().sort((a, b) => b.at[2] - a.at[2])) {
    const w = s.strokeWidth;
    const atom = (at: typeof center) => ball(p, at, s.radius, s.tone, w);
    if (s.molecule === "linear") {
      const outer = (at: typeof center) => ball(p, at, s.outerRadius ?? s.radius * 0.86, s.outerTone ?? "light", w);
      outer(start);
      if (s.planar) outer(end);
      atom(center);
      if (!s.planar) outer(end);
    } else if (s.molecule === "pair") {
      atom(start);
      atom(end);
    } else atom(center);
  }
  labels.forEach((pt, i) => {
    const q = m.labels![i];
    const particle = sites.find((e) => e.at.every((x, k) => x === q.at[k]));
    offsetLabel(p, q, pt, fs, 0, 0, particle?.site.radius ?? 0);
  });
  p.annotate(m.annotations);
  return p.group(m);
}
