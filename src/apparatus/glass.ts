import type {LinearGradient} from "vega";
import {particleScene} from "../chemistry/particle.js";
import {naturalSymbols} from "../earth/natural.js";
import type {GlasswareMark} from "./glass-types.js";
import {glassLayout, roundWall, type GlassFrame} from "./glass-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {ellipse, metal, polygon} from "../graphics/projected.js";
import {drawBurette, drawGlassStand} from "./glass-burette.js";
import {drawCalorimeter} from "./calorimeter.js";
import {drawBed} from "./glass-bed.js";
import {drawTap} from "./pressure-flask.js";
import {dimension} from "../graphics/diagram-dimension.js";

const shade = (side: string, center: string): LinearGradient => ({
  ...metal,
  stops: [
    {offset: 0, color: side},
    {offset: 0.51, color: center},
    {offset: 1, color: side},
  ],
});
const wash = (from: string, to: string): LinearGradient => ({
  gradient: "linear",
  x1: 0,
  x2: 0,
  y1: 0,
  y2: 1,
  stops: [
    {offset: 0, color: from},
    {offset: 1, color: to},
  ],
});

function pourRim(p: DiagramPainter, t: GlassFrame) {
  const {x, y, depth: d, stroke: s, r, rim, spout, wall} = t;
  if (spout === "none") {
    p.path(ellipse({x, y}, rim, d), s);
    if (wall) p.path(ellipse({x, y: y - wall * 0.13}, r - wall, t.di), s * 0.65);
    return;
  }
  const side = spout === "right" ? 1 : -1;
  const q = (u: number, v: number) => [x + side * u * r, y + v * d];
  const edge = (k: number) => {
    const radius = rim - k,
      dy = d - k * 1.17;
    const at = (a: number) => [x + side * radius * Math.cos(a), y + dy * Math.sin(a)];
    const end = at(1.31);
    return (
      "M" +
      end +
      "Q" +
      q(0.41, 0.963 - k / d) +
      "," +
      q(0.51, 1.084 - k / d) +
      "Q" +
      q(0.63, 1.19 - k / d) +
      "," +
      q(0.69, 0.98 - k / d) +
      "Q" +
      q(0.723, 0.8 - k / d) +
      "," +
      at(0.782) +
      "A" +
      [radius, dy, 0, 1, +(side < 0), ...end] +
      "Z"
    );
  };
  p.path(edge(0), s, "white");
  p.path(edge(Math.min(d * 0.42, wall)), s * 0.64);
  p.path("M" + q(0.604, 1.07) + "Q" + q(0.509, 1.79) + "," + q(0.388, 1.61) + "L" + q(0.247, 1.39), s * 0.7);
  for (const a of [-1, 1]) p.path("M" + q(a * (rim / r - 0.044), 0.315) + "Q" + q(a, 0.584) + "," + q(a, 0.97), s);
}

function stopper(p: DiagramPainter, f: GlassFrame) {
  const {x, y, nr: a, depth: d, stroke: s, cap} = f;
  const w = a * 1.16;
  const rim = roundWall(x, y, w, d, y + a * 0.189);
  p.path(rim.outline, s, "white");
  p.path(rim.top, s * 0.7);
  if (cap === "open") return;
  if (cap === "rubber") {
    const neck = roundWall(x, y - a * 0.61, a * 0.973, d, y + a * 0.12);
    p.path(neck.outline, s, shade("#555", "#a3a3a3"));
    p.path(neck.top, s * 0.69, "#444");
  } else {
    const h = a * 1.54,
      b = a * 0.728;
    const q = (u: number, v: number) => [x + u * b, y - h * v];
    p.path(
      "M" +
        q(-0.93, 0) +
        "Q" +
        q(-1, 0.12) +
        "," +
        q(-0.95, 0.44) +
        "Q" +
        q(-1, 0.55) +
        "," +
        q(-0.34, 0.697) +
        "L" +
        q(-0.25, 1) +
        "H" +
        (x + b * 0.25) +
        "L" +
        q(0.34, 0.697) +
        "Q" +
        q(1, 0.55) +
        "," +
        q(0.95, 0.44) +
        "L" +
        q(0.93, 0) +
        "Q" +
        q(0, -0.116) +
        "," +
        q(-0.93, 0) +
        "Z",
      s,
      "white",
    );
    const top = roundWall(x, y - h, a * 0.917, d * 0.59, y - h + a * 0.258);
    p.path(top.outline, s, "white");
    p.path(top.top, s * 0.59);
    p.path(
      "M" +
        [x - a * 0.664, y + a * 0.286] +
        "v" +
        a * 0.562 +
        "q" +
        [a * 0.664, d * 0.882, a * 1.328, 0] +
        "v" +
        -a * 0.562,
      s * 0.66,
    );
  }
}

function drawLiquid(p: DiagramPainter, t: GlassFrame) {
  const {q, x, level, surface: y, ri, liquidRadius: r, liquidDepth: d, bottom, bi, stroke: s, cy} = t;
  if (!level) return;
  const dark = q.shade === "dark",
    flat = q.shade === "none",
    fill = q.fill ?? (dark ? "#aaa" : "#dedede");
  const tone = flat ? fill : shade(fill, dark ? "#d4d4d4" : "#fff");
  const surface = flat ? fill : wash(dark ? "#ababab" : "#d8d8d8", "#f5f5f5");
  const edge = s * 0.44;
  if (t.bulb) {
    const radius = ri;
    const v = cy + radius * (1 - 2 * level);
    const body =
      level === 1
        ? ellipse({x, y: cy}, radius, radius)
        : "M" + [x - r, v] + "A" + [radius, radius, 0, +(level > 0.5), 0, x + r, v] + "Z";
    p.path(body, 0, dark ? wash("#bababa", "#888") : tone);
    if (r > 0) p.path(ellipse({x, y: v}, r, d), 0, surface);
  } else {
    const layer = roundWall(x, y, r, d, bottom, bi);
    const shape = t.cone
      ? "M" + [x - r, y] + "L" + [x - ri, bottom] + "A" + [ri, bi, 0, 0, 0, x + ri, bottom] + "L" + [x + r, y] + "Z"
      : layer.outline;
    p.path(shape, 0, tone);
    p.path(layer.top, t.thermal ? s * 1.4 : edge, surface, t.thermal ? "white" : flat ? "#555" : "#777");
    if (t.beaker || t.dish)
      p.path(
        ellipse({x, y: bottom}, ri, bi),
        s * 0.49,
        q.baseFill ? shade(q.baseFill, "#c4c4c4") : dark ? "#888" : shade("#eee", "#ccc"),
        "#888",
      );
  }
}
function drawGlass(p: DiagramPainter, t: GlassFrame) {
  const {x, y, r, flask, wall, stroke: s, outline, bottom, ri, bi, base, depth} = t;
  p.path(outline, 0, "white");
  drawLiquid(p, t);
  drawBed(p, t);
  if (t.q.contents) {
    const item = t.q.contents.mark;
    const group = item.type === "particleScene" ? particleScene(item) : naturalSymbols(item);
    p.marks.push({type: "group", encode: {update: {x: {value: t.anchor.x}, y: {value: t.anchor.y}}}, marks: [group]});
  }
  if (t.thermal) return drawCalorimeter(p, t);
  if (!flask) {
    const left = x - r,
      right = x + r;
    p.path("M" + [left, y] + "V" + bottom + "A" + [r, base, 0, 0, 0, right, bottom] + "V" + y, s);
    if (wall && !t.q.bed)
      p.path(
        "M" +
          [x - ri, y + depth * 0.84] +
          "V" +
          bottom +
          "A" +
          [ri, bi, 0, 0, 0, x + ri, bottom] +
          "V" +
          (y + depth * 0.84),
        s * 0.63,
      );
    pourRim(p, t);
  } else {
    p.path(outline, s);
    if (wall) {
      const a = t.nr - wall * 0.72;
      const inner = t.bulb
        ? "M" +
          [x - a, y] +
          "V" +
          (t.cy - Math.sqrt(ri * ri - a * a)) +
          "A" +
          [ri, ri, 0, 1, 0, x + a, t.cy - Math.sqrt(ri * ri - a * a)] +
          "V" +
          y
        : "M" +
          [x - a, y] +
          "V" +
          t.top +
          "L" +
          [x - ri, bottom] +
          "A" +
          [ri, bi, 0, 0, 0, x + ri, bottom] +
          "L" +
          [x + a, t.top] +
          "V" +
          y;
      p.path(inner, s * 0.65, undefined, "#777");
    }
    stopper(p, t);
  }
}

function drawAddition(p: DiagramPainter, t: GlassFrame) {
  const a = t.addition;
  if (!a) return;
  const {x, y, w, h} = a,
    b = w * 0.5,
    d = w * 0.227,
    s = t.stroke * 0.76;
  const l = x - b - d * 0.45,
    u = y - h / 2,
    piece = t.q.addition!;
  p.rect(l, u, w, h, s, piece.fill ?? "#eee");
  p.path(
    polygon({x: l, y: u}, {x: l + d, y: u - d * 1.43}, {x: l + d + w, y: u - d * 1.43}, {x: l + w, y: u}),
    s,
    piece.fill ?? "white",
  );
  p.path(
    polygon(
      {x: l + w, y: u},
      {x: l + w + d, y: u - d * 1.43},
      {x: l + w + d, y: u + h - d * 1.43},
      {x: l + w, y: u + h},
    ),
    s,
    "#aaa",
  );
  const start = y + h / 2 + w * 0.13;
  if (start < t.y) p.arrow({x, y: start}, {x, y: t.y + w * 0.25}, s, w * 0.62, w * 0.43);
}
export function glassware(m: GlasswareMark) {
  const {vessels, bridges, fs, sw} = glassLayout(m),
    p = new DiagramPainter(sw);
  for (const t of vessels) if (t.burette?.stand) drawGlassStand(p, t);
  for (const t of vessels) drawGlass(p, t);
  for (const b of bridges) {
    const {q, from, to, x, y, bore, delta, a, b: end, sign} = b;
    p.path(b.d, sw, shade("#bbb", "#ddd"));
    for (const [u, d] of [
      [from, sign],
      [to, -sign],
    ])
      p.path("M" + [u, y - bore * 0.5] + "q" + [-d * bore * 0.22, bore * 0.5, 0, bore], sw, "#bbb");
    drawTap(p, x, y, bore, !!q.closed);
    offsetLabel(p, q.label, b, fs, 0, -bore * 1.89);
    if (q.difference) {
      dimension(
        p,
        {x: a.x - sign * a.r, y: a.surface},
        {x: end.x + sign * end.r, y: end.surface},
        {
          axis: "y",
          baseline: delta.x,
          extension: 0,
          headSize: fs * 0.48,
          strokeWidth: sw * 0.82,
          dash: [fs * 0.25, fs * 0.13],
        },
        fs,
      );
      offsetLabel(p, q.difference, delta, fs, fs * 1.19);
    }
  }
  for (const t of vessels) {
    const {q, x, r, measure: a} = t;
    if (a && q.measure) {
      const u = x + a.side * (r + fs * 0.12);
      dimension(
        p,
        {x: u, y: a.high},
        {x: u, y: a.low},
        {
          axis: "y",
          baseline: a.x,
          strokeWidth: q.measure.strokeWidth ?? t.stroke * 0.73,
          headSize: q.measure.headSize ?? fs * 0.43,
          extension: q.measure.extension ?? fs * 0.44,
        },
        fs,
      );
    }
    drawAddition(p, t);
    if (t.burette) drawBurette(p, t);
    for (const {value, at, dx, dy} of t.labels) offsetLabel(p, value, at, fs, dx, dy);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
