import type {LinearGradient} from "vega";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {FlaskFrame} from "./manometer-geometry.js";
import {ellipse, metal, polygon} from "../graphics/projected.js";
import {offsetLabel} from "../graphics/diagram-label.js";

const glass: LinearGradient = {
  ...metal,
  stops: [
    {offset: 0, color: "#9a9a9a"},
    {offset: 0.49, color: "#e8e8e8"},
    {offset: 1, color: "#a5a5a5"},
  ],
};

export function drawTap(p: DiagramPainter, x: number, y: number, size: number, closed: boolean, vertical = false) {
  const w = size,
    sw = w * 0.034;
  const q = (a: number, b: number) => (vertical ? [x - b * w, y + a * w] : [x + a * w, y + b * w]);
  const block = (l: number, t: number, r: number, b: number, fill = "white") =>
    p.path("M" + [q(l, t), q(l, b), q(r, b), q(r, t)].join("L") + "Z", sw, fill);
  block(-0.188, -0.58, 0.188, 0.58);
  for (const sign of [-1, 1]) {
    block(-0.244, 0.56 * sign, 0.244, 0.63 * sign);
    block(-0.107, 0.64 * sign, 0.107, 0.746 * sign);
  }
  block(-0.036, -0.72, 0.036, -1.08, "#ddd");
  const [cx, cy] = q(0, -1.035);
  p.path(ellipse({x: cx, y: cy}, w * (vertical ? 0.164 : 0.063), w * (vertical ? 0.063 : 0.164)), sw * 0.81, "#cfcfcf");
  p.circle(x, y, 0.124 * w, sw, closed ? "#333" : "white");
}

function drawFunnel(p: DiagramPainter, f: FlaskFrame, fs: number) {
  const {
      flask: u,
      top,
      funnel: {x, y},
      w,
    } = f,
    spec = u.funnel!,
    b = spec.width / 2,
    h = spec.height;
  const tapY = y + h * 0.557,
    sw = u.strokeWidth ?? 1;
  const low = Math.min(top + w * 0.534, f.bottom - w * 0.16);
  p.rect(x - w * 0.0225, y + h * 0.446, w * 0.045, low - y - h * 0.446, sw * 0.82, "white");
  const neck = h * 0.46;
  const d =
    "M" +
    [x - b * 0.9, y] +
    "C" +
    [x - b * 0.22, y + h * 0.108, x - b * 1.78, y + neck * 0.62, x - b * 0.58, y + neck * 0.8] +
    "Q" +
    [x - b * 0.24, y + neck * 0.85, x - b * 0.21, y + neck] +
    "H" +
    (x + b * 0.21) +
    "Q" +
    [x + b * 0.24, y + neck * 0.85, x + b * 0.58, y + neck * 0.8] +
    "C" +
    [x + b * 1.78, y + neck * 0.62, x + b * 0.22, y + h * 0.108, x + b * 0.9, y] +
    "Z";
  p.path(d, sw, glass);
  p.path(ellipse({x, y}, b, b * 0.189), sw, "white");
  p.path(ellipse({x, y: y + b * 0.035}, b * 0.74, b * 0.09), sw * 0.65);
  p.path(ellipse({x, y: y + h * 0.1}, b * 0.62, b * 0.074), 0, "white");
  drawTap(p, x, tapY, w * 0.218, !!spec.closed, true);
  offsetLabel(p, spec.label, {x: x + b, y: y + h * 0.21}, fs, fs * 1.62, 0);
}

function conicalBody(p: DiagramPainter, f: FlaskFrame) {
  const {flask: u, x, w, h, top, bottom: y, neckWidth, baseHeight: b, surface, outline, lip} = f;
  const a = neckWidth / 2,
    sw = u.strokeWidth ?? 1.21,
    r = f.r;
  p.path(outline, sw, "white");
  const fill = u.fill ?? "#d8d8d8";
  const large = ellipse({x, y}, r * 0.91, b * 0.858);
  const level = u.level ?? 0;
  if (level) {
    const w = level * a + (1 - level) * r;
    p.path(
      "M" +
        [x - w, surface] +
        "L" +
        [x - r + 2, y] +
        "C" +
        [x - r + 2, y + b * 1.31, x + r - 2, y + b * 1.31, x + r - 2, y] +
        "L" +
        [x + w, surface] +
        "Z",
      0,
      fill,
    );
    p.path(
      ellipse({x, y: surface}, w, b * 0.68),
      0.38,
      u.shade
        ? {
            ...glass,
            stops: [
              {offset: 0, color: "#b5b5b5"},
              {offset: 0.6, color: "#f2f2f2"},
              {offset: 1, color: "#bdbdbd"},
            ],
          }
        : "#c6c6c6",
      "#888",
    );
  }
  p.path(large, 0.58, undefined, "#666");
  p.path(
    "M" + [x - r * 0.566, y + b * 0.722] + "Q" + [x, y + b * 1.04, x + r * 0.52, y + b * 0.757],
    0.88,
    undefined,
    "white",
  );
  p.path("M" + [x - a, top] + "Q" + [x, top + w * 0.104, x + a, top], sw * 0.49);
  p.path("M" + [x - a + 3, lip] + "V" + (top - 2), sw * 0.58);
  p.path("M" + [x + a - 3, lip] + "V" + (top - 2), sw * 0.58);
  p.path("M" + [x + a + 1, top + h * 0.106] + "l" + [w * 0.19, h * 0.548], sw * 0.66);
  if (u.particles) {
    const n = u.particles;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.4,
        depth = Math.sqrt((i + 1) / n),
        dx = Math.sin(angle) * depth * r * 0.84,
        dy = Math.cos(angle) * depth * b * 0.68;
      const floating = i % 5 === 0;
      const xx = x + (floating ? 0.47 : 1) * dx,
        yy = floating ? surface - (i % 3) * h * 0.137 - h * 0.493 : y + dy;
      const ball = w * 0.021;
      p.circle(xx, yy, ball, 0.48, "#aaa");
      p.circle(xx - ball * 0.35, yy - ball * 0.26, ball * 0.32, 0, "white");
      if (i % 3 === 1 && !floating)
        p.arrow({x: xx, y: yy - ball}, {x: xx, y: yy - w * 0.12}, 0.7, w * 0.064, w * 0.046);
    }
    for (let i = 0; i < 5; i++) {
      const xx = x + (i - 2) * w * 0.149,
        yy = surface - Math.sin(i * 0.83) * w * 0.116 + w * 0.014;
      p.circle(xx, yy - w * 0.105, w * 0.021, 0.49, "#aaa");
      p.arrow({x: xx, y: yy - w * 0.08}, {x: xx, y: yy + w * 0.015}, 0.69, w * 0.062, w * 0.049);
    }
  }
}

export function drawFlask(p: DiagramPainter, f: FlaskFrame, fs: number) {
  const {flask: u, surface, outline, r, x, y, w, stop, lip, gas, liquid} = f;
  const sw = u.strokeWidth ?? 1.12;
  if (u.kind === "cone") conicalBody(p, f);
  else {
    p.path(outline, 0, "white");
    if (u.level) {
      const b = Math.sqrt(Math.max(0, r * r - (surface - y) ** 2));
      const d =
        u.level === 1
          ? ellipse({x, y}, r, r)
          : "M" + [x - b, surface] + "A" + [r, r, 0, +(u.level > 0.5), 0, x + b, surface] + "Z";
      p.path(d, 0, u.shade ? glass : (u.fill ?? "#ccc"));
    }
    p.path(outline, sw);
  }
  if (u.kind !== "round") {
    const cone = u.kind === "cone";
    const a = Math.max(f.neckWidth * 0.57, w * 0.144);
    if (cone) {
      p.path(ellipse({x, y: lip - w * 0.048}, a * 1.075, w * 0.081), sw, "white");
      p.path(
        "M" +
          [x - a * 0.81, lip - w * 0.045] +
          "Q" +
          [x, lip + w * 0.05, x + a * 0.81, lip - w * 0.045] +
          "V" +
          (lip + w * 0.067) +
          "Q" +
          [x, lip + w * 0.162, x - a * 0.81, lip + w * 0.067] +
          "Z",
        0,
        metal,
      );
      p.path(
        "M" +
          [x - a * 0.815, stop + w * 0.025] +
          "v" +
          w * 0.103 +
          "q" +
          [a * 0.815, w * 0.069, a * 1.63, 0] +
          "v" +
          -w * 0.103 +
          "Z",
        sw * 0.81,
        metal,
      );
      p.path(ellipse({x, y: stop + w * 0.025}, a * 0.815, w * 0.046), sw * 0.72, "#444");
    } else {
      p.path(
        polygon({x: x - a, y: stop}, {x: x + a, y: stop}, {x: x + a * 0.806, y: lip}, {x: x - a * 0.806, y: lip}),
        sw,
        metal,
      );
      p.path("M" + [x - a, stop + w * 0.148] + "h" + a * 2, sw + w * 0.052, undefined, "black", "round");
      p.path(
        "M" + [x - a + w * 0.006, stop + w * 0.148] + "h" + (a * 2 - w * 0.012),
        w * 0.039,
        undefined,
        "white",
        "round",
      );
      p.line(x - a * 0.826, lip, x + a * 0.826, lip, sw, "#555");
    }
  }
  if (u.funnel) drawFunnel(p, f, fs);
  offsetLabel(p, u.gas, gas, fs);
  offsetLabel(p, u.liquid, liquid, fs);
}
