import type {MotionTrackMark} from "./motion-types.js";
import {motionLayout} from "./motion-geometry.js";
import {motionBody, motionSpring} from "./motion-body.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {diagramGuide} from "../../graphics/diagram-guides.js";
import {offsetLabel} from "../../graphics/diagram-label.js";

/** Dashed outline used for the grip just before a compressed spring is released. */
function releaseGrip(p: DiagramPainter, x: number, y: number, size: number) {
  const u = size / 26;
  const q = (a: number, b: number) => [x + u * a, y + u * b].join(",");
  const arc = (a: number, b: number, c: number, d: number, e: number, f: number) =>
    "C" + q(a, b) + " " + q(c, d) + " " + q(e, f);
  const line = (d: string) => p.path(d, 0.76 * u, undefined, "black", "round", [4 * u, 3 * u]);
  line(
    "M" +
      q(4, -78) +
      arc(-17, -67, -27, -59, -42, -54) +
      arc(-56, -44, -57, -21, -48, -7) +
      arc(-45, -1, -36, 0, -39, -7) +
      arc(-44, -14, -43, -26, -36, -37),
  );
  line("M" + q(-47, -48) + arc(-55, -39, -56, -22, -46, -13) + arc(-41, -9, -39, -11, -43, -16));
  line("M" + q(-52, -23) + arc(-56, -28, -56, -35, -53, -39) + "M" + q(-51, -10) + arc(-43, -6, -45, -2, -40, -2));
  line(
    "M" +
      q(-39, -42) +
      arc(-37, -38, -35, -37, -30, -39) +
      arc(-12, -45, 17, -48, 28, -40) +
      arc(36, -34, 33, -21, 36, -11) +
      arc(39, -1, 47, 1, 48, -11) +
      arc(50, -26, 54, -46, 52, -55) +
      "L" +
      q(55, -78),
  );
  line("M" + q(36, -26) + arc(43, -24, 45, -29, 49, -23) + "M" + q(39, -11) + arc(41, -16, 49, -15, 47, -9));
}
export function motionTrack(mark: MotionTrackMark) {
  const {axis, surface, caption, road, turnRadius: r, length: w, strokeWidth: sw = 1.22} = mark;
  const p = new DiagramPainter(sw);
  const {positions, intervals, walls, ticks, springs, guides, fontSize: fs} = motionLayout(mark);
  if (road) {
    const {height: h, skew = 0} = road;
    const skewX = h * skew;
    if (road.fill) p.path("M0,0h" + w + "l" + [skewX, -h] + "h" + -w + "Z", 0, road.fill);
    p.line(skewX, -h, skewX + w, -h);
    p.path(
      "M" + [skewX / 2, -h / 2] + "h" + w,
      road.centerWidth ?? sw,
      undefined,
      road.centerColor ?? "black",
      undefined,
      road.dash ?? [fs * 0.9, fs * 0.5],
    );
    if (road.laneGuides)
      for (const a of [0.25, 0.75])
        p.path("M" + [a * skewX, -a * h] + "h" + w, sw * 0.8, undefined, "black", undefined, [4.5, 3]);
  }
  if (r) p.path("M0," + -2 * r + "H" + w + "a" + [r, r, 0, 0, 1, 0, 2 * r]);
  for (const {edge, box, wall} of walls) {
    if (wall.shadow)
      for (let j = 0; j < 12; j++) p.rect(0, j, w, 1.02, 0, "rgb(" + [1, 2, 3].map(() => 230 + j * 2) + ")");
    p.rect(box.left, box.top, box.width, box.height, 0, wall.fill ?? "#e5e5e5");
    p.line(edge, box.top, edge, 0);
    offsetLabel(p, wall.label, box, fs * 0.88);
  }
  for (const {item, box} of intervals) {
    p.rect(box.left, 0, box.width, box.height, 0, item.fill ?? "#b5b5b5");
    offsetLabel(p, item.label, box, fs * 0.86, 0, box.height / 2 + fs * 0.65);
  }
  if (axis) {
    const head = axis.headSize ?? fs * 0.56;
    p.arrow({x: 0, y: 0}, {x: w, y: 0}, sw, head, head * 0.65);
    offsetLabel(p, axis.label, {x: w, y: 0}, fs, -fs * 0.3, fs * 0.51);
  } else p.line(0, 0, w, 0);
  offsetLabel(p, surface, {x: w, y: 0}, fs * 0.86, -1.32 * fs, fs * 0.68);
  offsetLabel(p, caption, {x: w / 2, y: 0}, fs, 0, fs * 2.1);
  for (const {start, end, tick} of ticks) {
    const {at, kind = "tick", size: length = 8} = tick;
    if (kind === "tick") p.line(at, 0, at, length, sw * 0.84);
    if (kind === "dot") p.circle(at, 0, tick.size ?? 4.3, 0, "black");
    if (kind === "gate") {
      p.path("M" + [at, 0] + "L" + [end.x, end.y], sw * 0.77, undefined, "black", undefined, [5, 3]);
      const d = (tick.size ?? 10) * (road?.skew ?? 0);
      p.path("M" + [at + d, -(tick.size ?? 10)] + "h" + (tick.size ?? 10) + "l" + [-d, tick.size ?? 10], sw * 0.7);
    }
    offsetLabel(p, tick.label, start, fs, 0, fs * 0.9);
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {body, box, arrow} of positions) {
    motionBody(p, body, box);
    if (body.shape === "speaker" || body.shape === "soundMeter")
      offsetLabel(p, body.sound?.frequency, box, fs, 0, -box.height / 2 - fs * 2.2);
    offsetLabel(p, body.label, box, fs);
    offsetLabel(p, body.title, box, fs, 0, -box.height / 2 - fs * 0.6);
    if (arrow && body.arrow) {
      const {tip, origin, mid, vertical} = arrow;
      const {inward, headSize: head = fs * 0.45, strokeWidth = sw * 1.44, label} = body.arrow;
      p.arrow(inward ? tip : origin, inward ? origin : tip, strokeWidth, head, head * 0.7);
      offsetLabel(p, label, mid, fs, vertical ? fs * 0.8 : 0, vertical ? 0 : -fs * 0.69);
    }
  }
  for (const {item, a, b, mid} of springs) {
    motionSpring(p, item, a, b);
    if (item.held) releaseGrip(p, mid.x, mid.y, fs);
  }
  p.annotate(mark.annotations, 1);
  return p.group(mark);
}
