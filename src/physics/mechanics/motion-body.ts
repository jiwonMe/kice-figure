import {drawSound} from "../waves/sound.js";
import type {DiagramPainter} from "../../graphics/diagram.js";
import type {MotionBody, MotionSpring} from "./motion-types.js";
import type {MotionBox} from "./motion-geometry.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";

function roundedBox(b: MotionBox, corner = 0) {
  const {left: l, right: r, width: w, height: h, top: t, bottom: y} = b;
  const a = Math.min(corner, w / 2, h / 2);
  if (!a) return "M" + [l, t] + "h" + w + "v" + h + "h" + -w + "Z";
  return (
    "M" +
    [l + a, t] +
    "H" +
    (r - a) +
    "q" +
    [a, 0, a, a] +
    "V" +
    (y - a) +
    "q" +
    [0, a, -a, a] +
    "H" +
    (l + a) +
    "q" +
    [-a, 0, -a, -a] +
    "V" +
    (t + a) +
    "q" +
    [0, -a, a, -a] +
    "Z"
  );
}

/** Proportions are relative to the contact box, including the wheel radius. */
export function motionBody(p: Pick<DiagramPainter, "path" | "circle" | "strokeWidth">, b: MotionBody, box: MotionBox) {
  const {width: w, height: h, y, left: l, right: r, top: t, bottom} = box;
  const {dash, strokeWidth: sw = p.strokeWidth, shape, fill = "white"} = b;
  const paint = (d: string, color = fill, width = sw) => p.path(d, width, color, "black", undefined, dash);
  const X = (v: number) => l + w * v,
    Y = (v: number) => t + h * v;
  const pt = (u: number, v: number) => X(u) + "," + Y(v);
  const line = (a: number, c: number, d: number, e: number, width = sw) =>
    p.path("M" + pt(a, c) + "L" + pt(d, e), width, undefined, "black", undefined, dash);
  if (shape === "speaker" || shape === "soundMeter") return drawSound(p, b, box);
  if (shape === "ball") {
    const a = w / 2,
      d = h / 2;
    paint("M" + [l, y] + "a" + [a, d, 0, 1, 0, w, 0] + "a" + [a, d, 0, 1, 0, -w, 0] + "Z");
  } else if (shape === "tray") {
    const thickness = Math.min(h, b.floor ?? h * 0.24),
      rim = Math.min(w / 2, b.rim ?? h * 0.36);
    const left = b.leftEnd === false ? 0 : rim,
      right = b.rightEnd === false ? 0 : rim;
    const base = bottom - thickness;
    paint(
      "M" +
        [l, bottom] +
        "V" +
        (left ? t : base) +
        "h" +
        left +
        "V" +
        base +
        "H" +
        (r - right) +
        "V" +
        (right ? t : base) +
        "H" +
        r +
        "V" +
        bottom +
        "Z",
    );
  } else if (shape === "cart" || shape === "trolley") {
    const lab = shape === "trolley";
    const wheel = lab ? Math.min(w * 0.13, h * 0.205) : Math.min(w * 0.155, h * 0.24),
      axle = bottom - wheel;
    const wheelPath = (cx: number, a: number) =>
      "M" + [cx - a, axle] + "a" + [a, a, 0, 1, 0, a * 2, 0] + "a" + [a, a, 0, 1, 0, -a * 2, 0] + "Z";
    const c = dash ? "white" : (b.fill ?? "#ccc");
    const end = (b.rim ?? w * 0.052) / w;
    paint(
      "M" +
        pt(lab ? 0 : end, lab ? 0.245 : 0.3) +
        "H" +
        X(lab ? 1 : 1 - end) +
        "V" +
        (axle - (lab ? 1 : 0)) +
        "H" +
        X(lab ? 0 : end) +
        "Z",
      c,
    );
    for (const s of [0, 1]) {
      const a = lab ? (s ? 0.85 : 0.09) : s ? 1 - end : 0;
      paint(
        "M" + pt(a, lab && !s ? 0.075 : 0) + "h" + end * w + "V" + (lab ? Y(0.245) : axle) + "h" + -end * w + "Z",
        c,
      );
      const cx = X(lab ? (s ? 0.83 : 0.17) : s ? 0.76 : 0.24);
      paint(wheelPath(cx, wheel), dash ? "white" : lab ? "#999" : "#303030", sw * 0.8);
      paint(wheelPath(cx, wheel * 0.68), lab ? c : "white", sw * 0.65);
      if (!dash) p.circle(cx, axle, wheel * 0.21, 0, "#555");
    }
  } else if (shape === "car") {
    const c = b.fill ?? (dash ? "white" : "#dedede");
    const parts = (a: number, d: number) => {
      const mid = (a + d) / 2;
      paint(
        "M" +
          pt(a, 0.055) +
          "L" +
          pt(d, 0.055) +
          "Q" +
          [X(d + 0.04), y] +
          " " +
          pt(d, 0.945) +
          "H" +
          X(a) +
          "Q" +
          [X(a - 0.04), y] +
          " " +
          pt(a, 0.055) +
          "Z",
        c,
        sw * 0.66,
      );
      if (!dash) for (const k of [0.12, 0.88]) line(mid - 0.05, k, mid + 0.05, k, sw * 0.55);
    };
    paint(
      "M" +
        pt(0.11, 0.04) +
        "H" +
        X(0.89) +
        "Q" +
        [r, t, r, Y(0.22)] +
        "V" +
        Y(0.78) +
        "Q" +
        [r, bottom] +
        " " +
        pt(0.89, 0.96) +
        "H" +
        X(0.11) +
        "Q" +
        [l, bottom, l, Y(0.77)] +
        "V" +
        Y(0.23) +
        "Q" +
        [l, t] +
        " " +
        pt(0.11, 0.04) +
        "Z",
      c,
      sw * 0.8,
    );
    parts(0.18, 0.79);
    paint(
      "M" +
        pt(0.28, 0.15) +
        "L" +
        pt(0.57, 0.15) +
        "Q" +
        pt(0.68, 0.5) +
        " " +
        pt(0.57, 0.85) +
        "H" +
        X(0.28) +
        "Q" +
        pt(0.22, 0.5) +
        " " +
        pt(0.28, 0.15) +
        "Z",
      dash ? "white" : "#efefef",
      sw * 0.65,
    );
    for (const side of [0, 1]) line(0.58, side, 0.65, side, sw * 1.4);
  } else if (shape === "cube") {
    const a = 0.18,
      d = 0.36;
    paint("M" + pt(0, d) + "L" + pt(a, 0) + "H" + r + "L" + pt(1 - a, d) + "Z", dash ? "white" : "#b4b4b4");
    paint("M" + pt(1 - a, d) + "L" + pt(1, 0) + "V" + Y(1 - d) + "L" + pt(1 - a, 1) + "Z", dash ? "white" : "#696969");
    paint("M" + pt(0, d) + "H" + X(1 - a) + "V" + bottom + "H" + l + "Z", b.fill ?? (dash ? "white" : "#969696"));
  } else if (shape === "stone") {
    paint(
      "M" +
        pt(0.35, 0.32) +
        "V" +
        Y(0.06) +
        "Q" +
        pt(0.38, 0) +
        " " +
        pt(0.45, 0) +
        "H" +
        X(0.7) +
        "L" +
        pt(0.8, 0.34) +
        "Z",
      "#999",
    );
    paint(
      "M" +
        pt(0.12, 0.38) +
        "Q" +
        pt(0.5, 0.17) +
        " " +
        pt(0.88, 0.38) +
        "Q" +
        pt(1.1, 0.83) +
        " " +
        pt(0.89, 0.98) +
        "H" +
        X(0.11) +
        "Q" +
        pt(-0.1, 0.83) +
        " " +
        pt(0.12, 0.38) +
        "Z",
      b.fill ?? "#858585",
    );
    line(0.1, 0.49, 0.9, 0.49, sw * 0.85);
  } else paint(roundedBox(box, b.corner));
}

/** A coil follows its two anchors, including the compressed state. */
export function coilPath(a: DiagramPoint, b: DiagramPoint, r: number, n: number, lead = 0.13, extent = 0.66) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.hypot(dx, dy);
  if (!d) return "";
  const point = (u: number, v: number) => [a.x + u * dx - (v * dy) / d, a.y + u * dy + (v * dx) / d].join(",");
  // Project a smooth helix along the line between the two contact points.
  const step = extent / n,
    k = 0.55228475;
  const wave = (j: number, sign = 0) => {
    const t = (j * Math.PI) / 2,
      cs = Math.cos(t),
      sn = Math.sin(t);
    const u = lead + step * (j / 4 + 0.72 * (1 - cs) + sign * (1 / 12 + k * 0.72 * sn));
    return point(u, -r * (sn + sign * k * cs));
  };
  let path = "M" + point(0, 0) + "L" + wave(0);
  for (let j = 0; j < 4 * n; j++) path += "C" + wave(j, 1) + " " + wave(j + 1, -1) + " " + wave(j + 1);
  return path + "L" + point(1, 0);
}
export function motionSpring(p: DiagramPainter, s: MotionSpring, a: DiagramPoint, b: DiagramPoint) {
  const d = coilPath(a, b, s.radius, s.coils ?? 6);
  if (d) p.path(d, s.strokeWidth ?? 1, undefined, "black", "round");
}
