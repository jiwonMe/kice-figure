import {drawElectrostatic} from "./electrostatic.js";
import type {LinearGradient} from "vega";
import type {DiagramPainter} from "../graphics/diagram.js";
import type {ApparatusFrame} from "./apparatus-geometry.js";
import type {RigFrame} from "./rig-geometry.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {between, offsetPoint} from "../graphics/diagram-vector.js";
import {ellipse, metal, polyline, quad, xy} from "../graphics/projected.js";

const brushed: LinearGradient = {
  ...metal,
  stops: [
    {offset: 0, color: "#888"},
    {offset: 0.46, color: "#ececec"},
    {offset: 1, color: "#888"},
  ],
};
const horizontal: LinearGradient = {...brushed, x2: 0, y2: 1};

function rounded(
  p: DiagramPainter,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  sw: number,
  fill: string | LinearGradient,
  stroke = "black",
) {
  const a = Math.min(r, w / 2, h / 2),
    u = w - 2 * a,
    v = h - 2 * a;
  p.path(
    "M" +
      [x - w / 2 + a, y - h / 2] +
      "h" +
      u +
      "q" +
      [a, 0, a, a] +
      "v" +
      v +
      "q" +
      [0, a, -a, a] +
      "h" +
      -u +
      "q" +
      [-a, 0, -a, -a] +
      "v" +
      -v +
      "q" +
      [0, -a, a, -a] +
      "Z",
    sw,
    fill,
    stroke,
  );
}

// Seven-segment numerals are stroked paths so they print without a display font.
function segmentedReading(p: DiagramPainter, x: number, y: number, text: string, size: number) {
  const r = size * 0.147,
    h = size * 0.323;
  const lines = [
    [-r, -h, r, -h],
    [r, -h, r, 0],
    [r, 0, r, h],
    [-r, h, r, h],
    [-r, 0, -r, h],
    [-r, -h, -r, 0],
    [-r, 0, r, 0],
  ];
  const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  const advance = (c: string) => size * (c === "." ? 0.162 : c === "N" ? 0.635 : 0.436);
  const chars = [...text.replace(/\s/g, "")];
  let left = x - chars.reduce((n, c) => n + advance(c), 0) * 0.5;
  for (const c of chars) {
    const cx = left + advance(c) * 0.5;
    if (c === "N") p.text(cx, y, c, {fontSize: size * 0.955});
    else if (c === ".") p.circle(cx, y + h, size * 0.046, 0, "black");
    else
      for (const [i, [a, b, q, t]] of lines.entries())
        if (masks[Number(c)] & (1 << i)) {
          const pad = size * 0.024;
          p.path(
            "M" +
              [cx + a + Math.sign(q - a) * pad, y + b + Math.sign(t - b) * pad] +
              "L" +
              [cx + q - Math.sign(q - a) * pad, y + t - Math.sign(t - b) * pad],
            size * 0.074,
            undefined,
            "black",
            "round",
          );
        }
    left += advance(c);
  }
}

function drawScale(p: DiagramPainter, f: ApparatusFrame, s: Extract<RigFrame, {kind: "scale"}>, sw: number) {
  const {x, y} = f.base,
    {width: w, height: h, scale: q, fill} = f.unit;
  const {style, readout: d, displayWidth: a, displayHeight: b, ledge, foot, plate, bodyHeight, bodyTop, buttons} = s;
  const l = x - w / 2,
    r = x + w / 2,
    t = y - h;
  if (style === "pan") {
    // A shallow pan, angled control panel, and a recessed power button.
    const Y = (v: number) => t + h * v;
    const rim =
      "M" +
      [l, Y(0.81)] +
      "L" +
      [l + w * 0.118, Y(0.095)] +
      "Q" +
      [l + w * 0.134, t, l + w * 0.17, t] +
      "H" +
      (r - w * 0.17) +
      "Q" +
      [r - w * 0.134, t, r - w * 0.118, Y(0.095)] +
      "L" +
      [r, Y(0.81)] +
      "Q" +
      [r + w * 0.014, Y(0.965), r - w * 0.105, Y(0.977)] +
      "Q" +
      [x, Y(1.033), l + w * 0.105, Y(0.977)] +
      "Q" +
      [l - w * 0.014, Y(0.965), l, Y(0.81)] +
      "Z";
    p.path(ellipse({x, y: y - h * 0.056}, w * 0.456, h * 0.071), 0, "black");
    p.path(rim, sw, fill ?? "white");
    p.rect(l + w * 0.043, Y(0.43), w * 0.914, h * 0.055, 0, "#666");
    p.path(
      "M" +
        [l + w * 0.057, Y(0.539)] +
        "H" +
        (r - w * 0.057) +
        "L" +
        [r - w * 0.038, Y(0.788)] +
        "Q" +
        [r - w * 0.027, Y(0.883), r - w * 0.106, Y(0.86)] +
        "Q" +
        [x, Y(0.91), l + w * 0.106, Y(0.86)] +
        "Q" +
        [l + w * 0.027, Y(0.883), l + w * 0.038, Y(0.788)] +
        "Z",
      sw * 0.77,
      "#e8e8e8",
    );
    p.path(
      "M" +
        [l + w * 0.049, Y(0.828)] +
        "Q" +
        [x, Y(0.938), r - w * 0.049, Y(0.828)] +
        "Q" +
        [x, Y(0.926), l + w * 0.049, Y(0.828)] +
        "Z",
      0,
      "#999",
    );
    rounded(p, d.x, d.y, a, b, 0, sw * 0.63, "white", "#666");
    const bx = x + w * 0.313;
    if (buttons) {
      rounded(p, bx, d.y, w * 0.125, h * 0.122, h * 0.027, sw * 0.66, "#555");
      p.circle(bx, d.y, h * 0.041, sw * 0.68, "#ddd");
      p.line(bx, d.y, bx, d.y - h * 0.045, sw * 0.85);
    }
  } else if (style === "column") {
    p.rect(d.x - w * 0.015, d.y, w * 0.03, y - d.y, sw * 0.92, "#ccc");
    p.rect(l, y - foot, w, foot, sw, "#ccc");
    p.rect(x - (w * plate) / 2, t, w * plate, ledge, sw, "#ccc");
    rounded(p, d.x, d.y, a * 1.14, b * 1.32, w * 0.011, sw, "#ccc");
    rounded(p, d.x, d.y, a, b, w * 0.008, sw, "white");
  } else {
    for (const sign of [-1, 1]) {
      const k = x + sign * w * 0.354;
      const footWidth = w * 0.141;
      p.rect(k - footWidth / 2, y - foot, footWidth, foot, sw * 0.66, "#dedede");
    }
    p.path(
      "M" + [x - (w * plate) / 2, t] + "h" + w * plate + "v" + ledge + "h" + -w * plate + "Z",
      sw,
      buttons === 0 || q?.stacked ? "white" : brushed,
    );
    const cy = bodyTop + bodyHeight * 0.5;
    rounded(p, x, cy, w, bodyHeight, bodyHeight * 0.125, sw, fill ?? "#d9d9d9");
    const inner = fill === "white" ? "#e4e4e4" : buttons > 1 ? "#999" : "#ccc";
    if (!q?.stacked)
      rounded(
        p,
        x + (q?.segments && buttons > 1 ? w * 0.001 : 0),
        cy,
        w * (q?.segments ? (buttons > 1 ? 0.76 : 0.716) : buttons ? 0.854 : 0.881),
        bodyHeight * 0.762,
        bodyHeight * 0.082,
        sw * 0.91,
        inner,
      );
    rounded(p, d.x, d.y, a, b, bodyHeight * 0.077, sw, "white");
    for (let j = 0; j < buttons; j++) {
      const col = q?.stacked
        ? 0.369
        : (q?.segments ? (buttons === 1 ? 0.263 : 0.311) : 0.35) - (buttons - j - 1) * (q?.segments ? 0.078 : 0.087);
      const row = q?.stacked ? (j - (buttons - 1) * 0.5) * bodyHeight * 0.334 : 0;
      p.circle(x + w * col, cy + row, Math.min(bodyHeight * 0.123, w * 0.054), sw * 0.92, "white");
    }
  }
  const v = q?.reading;
  if (q?.segments && v && /^\d+(?:\.\d+)?\s*N?$/.test(v.text))
    segmentedReading(p, d.x + (v.dx ?? 0), d.y + (v.dy ?? 0), v.text, v.fontSize ?? b * 0.96);
  else offsetLabel(p, v, d, b * 0.815);
}

function drawStand(p: DiagramPainter, f: ApparatusFrame, s: Extract<RigFrame, {kind: "stand"}>, sw: number) {
  const {x, y} = f.base,
    {width: w, height: h} = f.unit;
  const {rod: r, bar: b, rail, start, foot, round} = s;
  const rect = (cx: number, cy: number, width: number, height: number, fill: string | LinearGradient) =>
    rounded(p, cx, cy, width, height, 0, sw, fill);
  rect(x, y - h / 2, r, h, brushed);
  rect(start + w / 2, rail, w, b, horizontal);
  rect(x, rail, r * 1.68, b * 1.85, "#ccc");
  if (round) {
    const k = foot * 0.157;
    for (let i = 0; i < 2; i++) {
      const cy = y - k * (1 + i * 0.32),
        rx = foot * (0.5 - i * 0.081),
        ry = k * (1 - i * 0.19),
        drop = k * 0.399;
      p.path(
        "M" + [x - rx, cy - drop] + "v" + drop + "a" + [rx, ry, 0, 0, 0, rx * 2, 0] + "v" + -drop + "Z",
        sw,
        brushed,
      );
      p.path(ellipse({x, y: cy - drop}, rx, ry), sw, "#ddd");
    }
    rect(x, y - k * 2.07, r * 1.96, k * 0.84, brushed);
    p.path(ellipse({x, y: y - k * 2.49}, r * 0.98, k * 0.238), sw, "#ddd");
    rect(x, (y - k * 2.49 + rail + b) * 0.5, r, y - k * 2.49 - rail - b, brushed);
  } else {
    const a = foot / 2,
      c = r * 0.88;
    p.path(
      "M" +
        [x - a, y] +
        "v" +
        -c +
        "h" +
        foot +
        "v" +
        c +
        "h" +
        -a * 0.39 +
        "v" +
        -c * 0.31 +
        "h" +
        -a * 1.22 +
        "v" +
        c * 0.31 +
        "Z",
      sw,
      "#ccc",
    );
  }
  p.circle(x, rail, r * 0.34, sw * 0.65, "#e4e4e4");
  p.circle(x, rail, r * 0.148, sw * 0.58, "#555");
  p.line(x - r * 0.84, rail - b * 0.48, x + r * 0.84, rail + b * 0.48, sw * 0.61);
}

function drawGauge(p: DiagramPainter, f: ApparatusFrame, s: Extract<RigFrame, {kind: "springScale"}>, sw: number) {
  const {x, y} = f.base,
    {width: w, height: h} = f.unit;
  const top = y - h,
    t = top + w * (s.max ? 0.536 : 0.78),
    bottom = y - w * 0.117,
    a = w * 0.5;
  const {ticks, max, extension, edge, cap, fontSize} = s;
  const start = t + w * 0.224,
    span = bottom - start - w * 0.228,
    tickX = x - w * (max ? 0.253 : 0.053);
  p.circle(x, top + w * 0.152, w * 0.151, sw, "white");
  p.path(ellipse({x, y: t - w * 0.09}, w * 0.26, w * 0.149), sw, "#e3e3e3");
  p.rect(x - w * 0.37, bottom, w * 0.74, extension + y - bottom, sw * 0.73, "#e5e5e5");
  p.rect(x - a, t, w, bottom - t, sw, "white");
  rounded(p, x, t - w * 0.064, w * 1.1, cap, w * 0.021, sw, "#e6e6e6");
  rounded(p, x, edge + cap * 0.5, w * 1.1, cap, w * 0.021, sw, "#e6e6e6");
  rounded(p, tickX, start + span * 0.5, w * 0.14, span + w * 0.201, w * 0.088, sw, "#eee");
  for (let i = 0; i <= ticks; i++) {
    const yy = start + (span * i) / ticks;
    const major = i === 0 || i === ticks || i === Math.floor(ticks / 2);
    const u = w * (max ? (major ? 0.188 : 0.143) : major ? 0.328 : 0.248);
    p.line(tickX - u, yy, tickX - w * 0.068, yy, sw * 0.65);
    p.line(tickX + w * 0.068, yy, tickX + u, yy, sw * 0.65);
    if (major && max) p.text(x + w * 0.18, yy, String(+((max * i) / ticks).toFixed(2)), {fontSize});
  }
  p.path(
    "M" + [x, edge + cap] + "v" + w * 0.103 + "a" + [w * 0.111, w * 0.111, 0, 1, 1, -w * 0.11, w * 0.11],
    sw * 1.21,
    undefined,
    "black",
    "round",
  );
}

// The aperture goes behind the moving magnet. The winding is drawn in the
// normal scene order, so a body entering the coil passes behind its front.
export function drawCoilRim(p: DiagramPainter, f: ApparatusFrame) {
  const r = f.rig;
  if (r?.kind !== "solenoid" || !r.rim) return;
  const {x, y, rx, ry} = r.rim, sw = f.unit.strokeWidth ?? p.strokeWidth;
  p.path(ellipse({x, y}, rx, ry), sw, f.unit.fill ?? "#ededed");
  p.path(ellipse({x, y}, rx * 0.78, ry * 0.67), sw * 0.75, "#999");
}

export function drawRig(p: DiagramPainter, f: ApparatusFrame, r: RigFrame, sw: number) {
  const {
    unit: u,
    base: {x, y},
    plane,
  } = f;
  const {width: w, height: h, fill} = u;
  const l = x - w / 2,
    t = y - h;
  switch (r.kind) {
    case "metalSphere":
    case "chargingRod":
      return drawElectrostatic(p, u, f.base, r, sw);
    case "load": {
      if (u.depth) {
        p.path(quad(plane.top), sw, "#ddd");
        p.path(quad(plane.side), sw, "#aaa");
      }
      p.path(!u.depth && u.corner ? r.outline : quad(plane.face), sw, fill ?? "white");
      break;
    }
    case "scale":
      drawScale(p, f, r, sw);
      break;
    case "stand":
      drawStand(p, f, r, sw);
      break;
    case "springScale":
      drawGauge(p, f, r, sw);
      break;
    case "ceiling":
    case "floor": {
      const edge = r.center.y;
      if (fill)
        p.path(
          quad(plane.face),
          0,
          fill === "fade"
            ? {
                ...horizontal,
                stops: [
                  {offset: 0, color: r.kind === "floor" ? "#ddd" : "#fff"},
                  {offset: 1, color: r.kind === "floor" ? "#fff" : "#ddd"},
                ],
              }
            : fill,
        );
      p.line(l, edge, l + w, edge, sw);
      break;
    }
    case "pulley": {
      const {x, y: cy} = r.center,
        a = r.r;
      p.circle(x, cy, a, sw, fill ?? "#ccc");
      p.circle(x, cy, a * 0.786, sw, "white");
      if (u.spokes)
        for (let i = 0; i < 3; i++) {
          const pts = [12, 28, 52, 76, 97].map((q) => offsetPoint(r.center, i * 120 + q, a * 0.644));
          p.path(
            polyline(
              offsetPoint(r.center, i * 120 + 29, a * 0.4),
              ...pts,
              offsetPoint(r.center, i * 120 + 88, a * 0.4),
            ) + "Z",
            sw,
            "white",
          );
        }
      const b = a * 0.325;
      p.path("M" + [x - b, t] + "V" + cy + "a" + [b, b, 0, 0, 0, b * 2, 0] + "V" + t, sw, "white");
      p.circle(x, cy, a * 0.185, sw * 0.8, "#999");
      break;
    }
    case "solenoid": {
      if (r.rim) {
        const arc = (yy: number) => "Q" + [x, yy + 2 * r.depth, r.right, yy];
        p.path("M" + [l, t] + arc(t) + "V" + y + "Q" + [x, y + 2 * r.depth, l, y] + "Z",
          sw, fill ?? "#ededed");
        // At print size a dense winding is shown schematically. The actual
        // count is stored on the device and drives the calculated flux.
        const n = Math.min(r.turns, 5 + Math.round(Math.sqrt(r.turns) * 0.85));
        const rise = (u.coil?.reverse ? 1 : -1) * Math.min(h / (2 * n), h * 0.04);
        for (let i = 0; i < n; i++) {
          const v = t + h * (i + 0.5) / n;
          p.path("M" + [l + w * 0.02, v - rise / 2] + "Q" + [x, v + 2 * r.depth, r.right - w * 0.02, v + rise / 2],
            sw * 0.86, undefined, "black", "round");
        }
        for (const tip of [r.a, r.b]) {
          p.line(tip.x, y + r.depth * 0.48, tip.x, tip.y, sw);
          p.circle(tip.x, tip.y, sw * 1.65, sw * 0.8, "#555");
        }
        break;
      }
      const width = u.strokeWidth ?? 2.17,
        back = fill ?? "#888";
      for (const front of [false, true]) {
        for (const arc of r.arcs)
          if (arc.front === front) {
            if (front) p.path(arc.d, width + 1.87, undefined, "white", "round");
            p.path(arc.d, width, undefined, front ? "black" : back, "round");
          }
      }
      const color = (front: boolean) => (front !== !!u.coil?.reverse ? "black" : back);
      p.line(r.left, r.center.y, r.a.x, r.a.y, width, color(true));
      p.line(r.right, r.center.y, r.b.x, r.b.y, width, color(false));
      break;
    }
    case "cylinder":
    case "magnet": {
      const {at, body, cap, edge, first, split, cyl, magnet, arc, horizontal: rot, fontSize} = r;
      const shade = fill ?? "#c9c9c9";
      const ink = (n: boolean) => (n ? shade : "white");
      const top = magnet ? ink(first === "N") : (u.cylinder?.first ?? "white");
      const end = magnet ? ink(first === "S") : (u.cylinder?.last ?? "white");
      p.path(
        body(0, 1, true),
        sw,
        magnet ? top : u.cylinder?.shaded ? (rot ? horizontal : brushed) : (fill ?? "white"),
      );
      if (magnet) {
        p.path(body(split, 1), 0, end);
        p.path(r.outline, sw);
        if (!cyl) p.path(polyline(at(split, -1), at(split, 1)), sw * 0.83);
      }
      if (cyl) {
        const face = u.cylinder?.face ?? (rot ? "last" : "first");
        for (const k of [0, 1]) {
          const paint = k ? end : top;
          if (face === "both" || face === (k ? "last" : "first")) p.path(cap(k), sw, paint);
          else {
            if (!magnet && (k ? u.cylinder?.last : u.cylinder?.first)) {
              p.path(cap(k), 0, paint);
              p.path("M" + xy(at(k, -1)) + edge(k, !!k), sw);
            }
            if (u.cylinder?.hidden)
              p.path("M" + xy(at(k, -1)) + edge(k, !k), sw * 0.9, undefined, "black", "butt", [4.5, 3.5]);
          }
        }
      }
      if (magnet && u.magnet?.symbols !== false) {
        for (const k of [0, 1]) {
          const q = at(k ? (1 + split) / 2 : split / 2);
          const text = k ? (first === "N" ? "S" : "N") : first;
          const shift = arc * (rot ? -0.58 : 1.01);
          p.text(q.x + (rot ? shift : 0), q.y + (rot ? 0 : shift), text, {
            fontSize,
            haloWidth: u.magnet?.relief ? fontSize * 0.13 : undefined,
          });
        }
      }
      break;
    }
  }
}

export function drawSuspension(p: DiagramPainter, f: ApparatusFrame, fs: number) {
  const frame = f.suspension,
    h = f.unit.hang;
  if (!frame || !h) return;
  const {a, b, mid, angle, length, d} = frame;
  const sw = h.strokeWidth ?? p.strokeWidth;
  if (d && length) p.path(d, sw, undefined, "black", "round");
  if (h.corners && length) {
    const k = Math.min(length * 0.46, h.cornerSize ?? fs * 0.35);
    for (const [v, other, where] of [
      [a, b, "top"],
      [b, a, "bottom"],
    ] as const) {
      if (h.corners !== "both" && h.corners !== where) continue;
      const c = between(v, other, k / length);
      p.path(polyline(offsetPoint(v, angle + 90, k), offsetPoint(c, angle + 90, k), c), sw * 0.84);
    }
  }
  offsetLabel(p, h.label, mid, fs, (h.kind === "spring" ? frame.radius : 0) + fs * 0.72, 0);
}
