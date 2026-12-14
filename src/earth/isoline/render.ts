import {developField} from "./open.js";
import {drawStudyAreas} from "../../graphics/study-area.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {barLayout} from "./keys.js";
import {northPath} from "../../graphics/diagram-vector.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {fieldLayout, hachurePath} from "./layout.js";
import type {IsolineMapMark as Field, FieldScale} from "./types.js";

function scaleBar(p: DiagramPainter, b: FieldScale, m: Field) {
  const {x, y, width, style} = b;
  const {box, fs, sw, dir, h, baseline, tx} = barLayout(b, m);
  if (box) p.rect(box.x, box.y, box.width, box.height, fs * 0.05, "white");
  if (style === "split") {
    p.rect(x, y - h / 2, width, h, sw, "white");
    p.rect(x + width / 2, y - h / 2, width / 2, h, 0, "black");
    for (const u of [x, x + width]) p.line(u, y, u, y + dir * h * 1.1, sw);
  } else {
    p.line(x, y, x + width, y, sw);
    for (const u of [x, x + width]) p.line(u, y, u, y + dir * h, Math.min(sw, fs * 0.075));
  }
  if (!b.hideZero) p.text(x, baseline, "0", {fontSize: fs});
  p.text(tx, baseline, b.text, {fontSize: fs}, b, "text");
}
export function isolineMap(raw: Field) {
  const m = developField(raw);
  const {lines, fs, sw, sites, north, bar, study} = fieldLayout(m);
  const p = new DiagramPainter(sw),
    ink = new DiagramPainter(sw);
  const w = m.width,
    h = m.height;
  const bounds = "M0,0H" + w + "V" + h + "H0Z";
  // A terrain sheet is selectable even in the spaces between printed lines.
  // Keep transparent annotation overlays click-through.
  if (m.grid?.geo && m.frameWidth !== 0) p.path(bounds, 0, "white", "black", undefined, undefined, 0);
  for (const {q, ruler} of lines) if (q.closed && q.fill) ink.path(ruler.d, 0, q.fill);
  for (const line of lines) {
    const {q, ruler, sw} = line;
    for (const interval of line.ink) {
      const d = ruler.slice(interval.start, interval.end);
      if (d)
        ink.path(d, sw, undefined, q.stroke, "butt", q.dash, undefined, {dashOffset: interval.start * ruler.length});
    }
    const d = hachurePath(line);
    if (d) ink.path(d, q.hachures?.strokeWidth ?? sw, undefined, q.stroke);
  }
  for (const {q, text, labels, fs} of lines)
    for (const {x, y, angle} of labels)
      ink.text(x, y, text, {fontSize: fs, angle, fill: q.stroke, haloWidth: q.haloWidth}, q, "value");
  if (ink.marks.length) p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(bounds)}}, marks: ink.marks});
  const frame = m.frameWidth ?? Math.min(sw, fs * 0.058);
  if (frame > 0) p.rect(0, 0, w, h, frame);
  for (const site of sites) {
    const {radius: r, s} = site;
    if (r > 0 && s.symbol === "summit") {
      const d = "M" + site.x + "," + (site.y - r) + "l" + r + "," + 1.8 * r + "h" + -2 * r + "Z";
      p.path(d, r * 0.34, "black", "white");
      p.path(d, 0, "black");
    } else if (r > 0) p.circle(site.x, site.y, r, 0, "black");
    offsetLabel(p, s.label, site, fs, 0, -fs * 0.9, r);
  }
  drawStudyAreas(p, study);
  if (north && m.north) {
    const line = m.north.strokeWidth ?? sw,
      {box, base, tip, arm, scale} = north;
    if (box) p.rect(box.x, box.y, box.width, box.height, Math.min(line, fs * 0.06), "white");
    p.path(northPath(base, tip, scale, arm), line);
  }
  if (bar) scaleBar(p, bar, m);
  p.annotate(m.annotations, sw);
  return p.group(m);
}
