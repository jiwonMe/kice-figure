import {DiagramPainter} from "../../graphics/diagram.js";
import {labelBox} from "../../graphics/diagram-label.js";
import {polygon, polyline, xy} from "../../graphics/projected.js";
import {captions, markStar, markDimension} from "./render.js";
import {section} from "./geometry.js";
import {sectionCaptions} from "./layout.js";
import type {SeismicSectionMark} from "./types.js";

function house(p: DiagramPainter, x: number, size: number) {
  const at = (u: number, v: number) => ({x: x + u * size, y: -v * size});
  const sw = p.strokeWidth * 0.84;
  p.path(
    polygon(at(-0.34, 0), at(0.34, 0), at(0.34, 0.43), at(0.5, 0.43), at(0, 0.83), at(-0.5, 0.43), at(-0.34, 0.43)),
    sw,
    "#b5b5b5",
  );
  p.rect(x - size * 0.25, -size * 0.38, size * 0.25, size * 0.16, sw, "white");
  p.rect(x + size * 0.065, -size * 0.39, size * 0.19, size * 0.39, sw, "white");
}

export function seismicSection(m: SeismicSectionMark) {
  const {width, height, fontSize: fs = 21, fill = "#e5e5e5", strokeWidth: sw = 1.15} = m;
  const p = new DiagramPainter(sw);
  const g = section(m),
    {sign, station, source, foot, arc, angleStart, angleEnd, angleRadius: r} = g;
  const notes = sectionCaptions(m);
  p.rect(0, 0, width, height, 0, fill);
  p.line(0, 0, width, 0);
  house(p, station.x, g.house);
  if (m.depthLabel?.text) {
    const b = labelBox(m.depthLabel, g.depthSide, fs, 0, fs * 0.92);
    const start = {x: b.x, y: b.y + b.height / 2 + fs * 0.1};
    p.arrow(start, {x: start.x, y: start.y + fs * 1.3}, sw, fs * 0.6, fs * 0.37);
  }
  const size = Math.min(fs * 0.5, source.y * 0.72, Math.abs(foot.x - station.x) * 0.72);
  if (size > 0.2) {
    p.path(
      polyline(foot, {x: foot.x - sign * size, y: 0}, {x: foot.x - sign * size, y: size}, {x: foot.x, y: size}),
      sw * 0.8,
    );
    p.path(polyline(foot, source), sw * 0.86, undefined, "black", "butt", [0.25 * fs, 0.13 * fs]);
  }
  p.arrow(source, station, sw, fs * 0.6, fs * 0.38);
  if (m.measure) markDimension(p, station, source, arc, fs);
  p.path(markStar(source, m.sourceSize ?? fs * 0.79, 12, 0.58), 0, "#666666");
  if (m.angle > 0 && r > 0) {
    p.path("M" + xy(angleStart) + "A" + r + " " + r + " 0 0 " + (sign < 0 ? 0 : 1) + " " + xy(angleEnd), sw * 0.8);
    const angle = notes.find((q) => q.path[0] === "angleLabel");
    if (angle && angle.value.leader) {
      const box = labelBox(angle.value, angle.at, fs, angle.dx, angle.dy);
      const a = g.angleMid,
        b = {x: box.x, y: box.y + Math.sign(a.y - box.y) * box.height * 0.42};
      p.path("M" + xy(a) + "Q" + xy({x: b.x, y: a.y + fs * 0.28}) + " " + xy(b), sw * 0.7);
      angle.value.leader = false;
    }
  }
  captions(p, notes, fs, fill);
  p.annotate(m.annotations);
  return p.group(m);
}
