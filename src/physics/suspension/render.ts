import svgpath from "svgpath";
import {DiagramPainter} from "../../graphics/diagram.js";
import {experiment, fixed, type Series} from "./model.js";
import {curvePath, curves, domain, fractionX, fractionY, type Curve, type Domain} from "./plots.js";
import {scene, sceneWidth} from "./scene.js";
import {roads, type SuspensionLabMark} from "./types.js";
import {placePath} from "./vehicle.js";

export const paperWidth = 600;
export const paperHeight = (m: SuspensionLabMark) => m.output === "scene" ? 145 : m.output === "graphs" ? 167 : 312;
export const sceneName = "kiceSuspensionScene";

function picture(m: SuspensionLabMark, result: Series, sw: number, fs: number) {
  const p = new DiagramPainter(sw), u = m.width / sceneWidth;
  const {lines, labels, parts} = scene(m, result, m.time);
  for (const {paths, at} of parts) {
    for (const {d, fill, pen} of paths) {
      const path = placePath(d, at).scale(u).round(4).toString();
      p.path(path, sw * pen * at.scale / 1.6, fill, "black", "round");
    }
  }
  for (const {d, pen, stroke, dash, fill} of lines)
    p.path(svgpath(d).scale(u).round(4).toString(), sw * pen / 1.6, fill, stroke, "round", dash?.map(n => n * u));
  for (const q of labels) {
    p.text(q.x * u, q.y * u, q.text, {fontSize: fs * q.size / 18, align: q.align});
  }
  p.text(8 * u, 26 * u, fixed(m.time, 3) + " s", {fontSize: fs, align: "left"});
  return p.group({x: 0, y: 0, name: sceneName});
}

function graph(p: DiagramPainter, c: Curve, domain: Domain, u: number, fs: number, left: number, time: boolean) {
  const w = 250 * u, h = 89 * u, sw = p.strokeWidth;
  const x = left * u, y = 42 * u;
  const label = (a: number, b: number, text: string, align?: "left" | "right") =>
    p.text(a, b, text, {fontSize: fs * 0.92, align});
  p.text(x, y - 15 * u, c.label + (c.unit ? " (" + c.unit + ")" : ""), {fontSize: fs, align: "left"});
  for (const v of [c.lo, (c.lo + c.hi) / 2, c.hi]) {
    const row = y + h * fractionY(c, v);
    if (v !== c.lo) p.line(x, row, x + w, row, sw * 0.65, "#aaa", [3 * u, 3 * u]);
    p.line(x - 3 * u, row, x, row, sw);
    label(x - 6 * u, row, String(+v.toPrecision(3)) + (c.clipped && v === c.hi ? "↑" : ""), "right");
  }
  for (const v of domain.ticks) {
    const col = x + w * fractionX(domain, v);
    p.line(col, y + h, col, y + h + 3 * u, sw);
    label(col, y + h + 11 * u, String(v));
  }
  label(x + w / 2, y + h + 28 * u, time ? "시간 (s)" : "주파수 (Hz)");
  p.line(x, y, x, y + h, sw);
  p.line(x, y + h, x + w, y + h, sw);
  for (const ref of c.reference ? [true, false] : [false]) {
    // Aim for at least two samples per printed unit even on a small copy.
    const path = svgpath(curvePath(c, domain, 600, 180, ref)).scale(w / 600, h / 180).translate(x, y).round(3);
    p.path(path.toString(), (ref ? 1.25 : 1.5) * sw, undefined, ref ? "#777" : "black",
      "round", ref ? [5 * u, 4 * u] : undefined);
  }
}

/** Print a frozen, re-editable figure. The UI, playback cursor and animation
 * clock do not enter the document or the SVG. */
export function suspensionLab(m: SuspensionLabMark) {
  const result = experiment(m), u = m.width / paperWidth;
  const fs = m.fontSize ?? 12 * u, sw = m.strokeWidth ?? u;
  const p = new DiagramPainter(sw);
  p.rect(0, 0, m.width, u * paperHeight(m), 0, "white");
  if (m.output !== "graphs") p.marks.push(picture(m, result.current, sw, fs));
  if (m.output !== "scene") {
    const plot = new DiagramPainter(sw);
    const time = m.view === "time", range = domain(m);
    const title = time ? roads[m.road] + " · " + +fixed(m.speed, 2) + " km/h" : "주파수 응답";
    plot.text(8 * u, 7 * u, title, {fontSize: fs, align: "left"});
    if (m.compare) {
      plot.line(408 * u, 7 * u, 436 * u, 7 * u, 1.5 * sw);
      plot.text(443 * u, 7 * u, "현재 설정", {fontSize: fs, align: "left"});
      plot.line(509 * u, 7 * u, 537 * u, 7 * u, 1.25 * sw, "#777", [5 * u, 4 * u]);
      plot.text(544 * u, 7 * u, "기준 설정", {fontSize: fs, align: "left"});
    }
    curves(m, result).forEach((c, i) => graph(plot, c, range, u, fs, 37 + 302 * i, time));
    p.marks.push(plot.group({x: 0, y: m.output === "graphs" ? 0 : 145 * u}));
  }
  p.annotate(m.annotations);
  return p.group(m);
}
