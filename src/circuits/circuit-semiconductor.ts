import type {CircuitPainter} from "./circuit-painter.js";

type Device = {id: string; strokeWidth?: number};
type TwoPin = Device & {from: string; to: string};
type Transistor = Device & {
  kind: "transistor";
  contactRadius?: number;
} & (
    | {
        variant: "npn" | "pnp";
        ports: {base: string; collector: string; emitter: string};
        radius?: number;
        bold?: boolean;
      }
    | {
        variant: "layers";
        ports: {base: string; left: string; right: string};
        width: number;
        height: number;
        regions?: [string, string, string];
        fontSize?: number;
      }
  );

export type ExtraComponent =
  | Transistor
  | (TwoPin & {kind: "concealed"; width: number; height: number; text: string; fontSize?: number; offset?: number})
  | (TwoPin & {kind: "oscilloscope"; width: number; height: number})
  | (TwoPin & {kind: "ledModule"; width: number; height: number})
  | (TwoPin & {kind: "piezoIgniter"; width: number; height: number})
  | (TwoPin & {kind: "loopAntenna"; width: number; height: number})
  | (TwoPin & {kind: "indicatorLed"; thickness?: number});

type Point = {x: number; y: number};
const midpoint = (a: Point, b: Point) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function transistor(c: Transistor, p: CircuitPainter) {
  if (new Set(Object.values(c.ports)).size !== 3) throw new RangeError(c.id + " needs three distinct terminals");
  const b = p.node(c.ports.base);
  const pin = (terminal: Point, target: Point) => {
    p.line(terminal.x, terminal.y, target.x, target.y);
    if (c.contactRadius) p.circle(terminal.x, terminal.y, c.contactRadius, p.strokeWidth, "white");
  };
  // The three layers in the cutaway are intentionally unnamed. Inferring their
  // doping or assigning collector/emitter here could give away an exam answer.
  if (c.variant === "layers") {
    const l = p.node(c.ports.left),
      r = p.node(c.ports.right);
    const {x, y} = midpoint(l, r),
      w = c.width,
      h = c.height;
    p.rect(x - w / 2, y - h / 2, w, h, p.strokeWidth, "white");
    for (const sign of [-1, 1]) p.line(x + sign * w * 0.107, y - h / 2, x + sign * w * 0.107, y + h / 2);
    pin(l, {x: x - w / 2, y});
    pin(r, {x: x + w / 2, y});
    pin(b, {x, y: y + (Math.sign(b.y - y) * h) / 2});
    c.regions?.forEach((label, i) => {
      const fontSize = c.fontSize ?? 26;
      if (label)
        p.text(x + (i - 1) * w * 0.3035, y - (/^[a-z]+$/.test(label) ? fontSize * 0.11 : 0), label, {fontSize});
    });
    return;
  }
  const collector = p.node(c.ports.collector),
    emitter = p.node(c.ports.emitter);
  const span = distance(collector, emitter);
  if (span === 0) throw new RangeError("transistor needs distinct collector and emitter positions");
  // The collector–emitter rail sets the tangent. Project B onto this rail to
  // allow asymmetric lead lengths as well as rotations and reflections.
  const tx = (emitter.x - collector.x) / span,
    ty = (emitter.y - collector.y) / span;
  const side = Math.sign((b.x - collector.x) * ty - (b.y - collector.y) * tx);
  if (!side) throw new RangeError("transistor base cannot lie on the collector–emitter rail");
  const nx = side * ty,
    ny = -side * tx;
  const t = (b.x - collector.x) * tx + (b.y - collector.y) * ty;
  const r = c.radius ?? 27,
    offset = c.bold ? 0.57 : 0.33;
  const pos = (n: number, u: number) => ({
    x: collector.x + (t + u * r) * tx + (offset + n) * r * nx,
    y: collector.y + (t + u * r) * ty + (offset + n) * r * ny
  });
  const center = pos(0, 0),
    base = c.bold ? 0.4 : 0.47;
  const baseHalf = c.bold ? 0.68 : 0.65;
  const a = pos(base, -baseHalf),
    z = pos(base, baseHalf);
  p.circle(center.x, center.y, r, r * (c.bold ? 0.095 : 0.04));
  pin(b, pos(base, 0));
  p.line(a.x, a.y, z.x, z.y, r * (c.bold ? 0.19 : 0.13));
  for (const sign of [-1, 1]) {
    const near = pos(base, sign * (c.bold ? 0.29 : 0.17));
    const far = pos(-offset, sign * Math.sqrt(1 - offset ** 2));
    pin(sign < 0 ? collector : emitter, far);
    p.line(near.x, near.y, far.x, far.y);
    if (sign < 0) continue;
    const [start, tip] = c.variant === "npn" ? [near, far] : [far, near];
    const length = distance(start, tip);
    const dx = (start.x - tip.x) / length,
      dy = (start.y - tip.y) / length;
    const shaft = r * (c.bold ? 0.45 : 0.55),
      wing = shaft * 0.33;
    const end = (d: number, w: number) => `${tip.x + dx * d - dy * w},${tip.y + dy * d + dx * w}`;
    p.path(`M${end(0, 0)} L${end(shaft, wing)} L${end(shaft * 0.76, 0)} L${end(shaft, -wing)} Z`, 0, "black");
  }
}

function oscilloscope(p: CircuitPainter, x: number, y: number, w: number, h: number) {
  const unit = w / 74;
  p.rect(x, y, w, h, unit, "#eee");
  const screen = w * 0.42;
  p.rect(x + 3 * unit, y + 3 * unit, screen, h - 6 * unit, unit, "#555");
  for (let i = 1; i < 8; ++i)
    p.line(
      x + 3 * unit + (i * screen) / 8,
      y + 5 * unit,
      x + 3 * unit + (i * screen) / 8,
      y + h - 5 * unit,
      0.5 * unit,
      "#ddd"
    );
  for (let i = 1; i < 6; ++i)
    p.line(
      x + 5 * unit,
      y + 3 * unit + (i * (h - 6 * unit)) / 6,
      x + screen + unit,
      y + 3 * unit + (i * (h - 6 * unit)) / 6,
      0.5 * unit,
      "#ddd"
    );
  for (let i = 0; i < 8; ++i) p.rect(x + w * 0.5 + i * 4.35 * unit, y + 3 * unit, 3 * unit, 3 * unit, 0.5 * unit);
  for (let i = 0; i < 4; ++i) {
    const cx = x + w * 0.53 + i * w * 0.127;
    p.rect(cx - 4 * unit, y + 8 * unit, 8 * unit, h - 10 * unit, 0.4 * unit, "#ccc");
    for (let j = 0; j < 3; ++j)
      p.circle(cx, y + 11 * unit + (j * (h - 18 * unit)) / 3, 1.85 * unit, 0.55 * unit, "#aaa");
  }
}

function ledModule(p: CircuitPainter, x: number, y: number, w: number, h: number) {
  const unit = w / 67;
  p.rect(x, y, w, h, unit, "#b9b9b9");
  p.path(`M${x + w * 0.05},${y - h * 0.93} v${h * 0.94} h${w * 0.9} v${-h * 0.94}`, unit, "#e5e5e5");
  for (const sign of [-1, 1]) {
    const cx = x + w * (0.5 + sign * 0.16);
    const clamp = x + w * (0.5 + sign * 0.205);
    p.rect(clamp - w * 0.18, y + h * 0.015, w * 0.36, h * 0.16, unit, "#ddd");
    p.rect(clamp - w * 0.11, y + h * 0.015, w * 0.22, h * 0.09, unit, "white");
    for (const side of [-1, 1])
      p.rect(clamp + (side * 0.18 - 0.02) * w, y - h * 0.02, w * 0.04, h * 0.3, 0.8 * unit, "#777");
    p.rect(cx - 4 * unit, y + h * 0.74, 8 * unit, h * 0.24, unit, "white");
    const px = x + w * (0.5 + sign * 0.38),
      py = y + h * 0.88;
    p.line(px - 4 * unit, py, px + 4 * unit, py, unit);
    if (sign < 0) p.line(px, py - 4 * unit, px, py + 4 * unit, unit);
  }
  for (const [i, color] of ["#aaa", "#111", "#444", "#666", "#888", "#aaa", "#ccc", "#eee"].entries())
    p.circle(x + w / 2, y + h * 0.53, unit * (11 - i * 1.37), i === 0 ? unit : 0, color);
}

/** Crimp cap and the smaller exposed jaw, aligned with the incoming lead. */
function clip(p: CircuitPainter, pin: Point, angle: number, length: number, thickness: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const point = (u: number, v: number) =>
    `${pin.x + c * length * u - s * thickness * v},${pin.y + s * length * u + c * thickness * v}`;
  const width = Math.min(0.85, thickness / 5);
  p.path(
    `M${point(-0.35, -0.17)} L${point(-0.73, -0.17)} L${point(-0.9, 0.07)} L${point(-0.5, 0.17)} L${point(-0.35, 0.17)} Z`,
    width,
    "#eee"
  );
  p.path(
    `M${point(-0.46, -0.37)} L${point(0.23, -0.5)} L${point(0.36, -0.33)} L${point(0.58, -0.28)}
    L${point(0.58, 0.22)} L${point(0.29, 0.41)} L${point(-0.46, 0.37)} Z`,
    width,
    "#aaa"
  );
  p.path(`M${point(0.25, -0.32)} L${point(0.26, 0.19)} L${point(0.45, 0.27)}`, width);
}

function piezo(p: CircuitPainter, a: Point, b: Point, w: number, h: number) {
  const {x, y} = midpoint(a, b);
  const line = p.strokeWidth;
  const plate = w * 0.4,
    padHeight = h * 0.349;
  p.rect(x - w / 2, y - h * 0.235, w, h * 0.44, line * 0.68, "#eee");
  p.rect(x - w * 0.49, y - h * 0.252, w * 0.98, h * 0.02, line * 0.62, "white");
  for (const sign of [-1, 1]) {
    const end = sign < 0 ? a : b;
    const cx = x + sign * w * 0.279,
      left = cx - plate / 2;
    p.rect(left, y - padHeight / 2, plate, padHeight, line * 0.7, "#ccc");
    const pin = (u: number, v: number) => ({x: x + sign * u * w, y: y - v * h});
    const point = (u: number, v: number) => `${pin(u, v).x},${pin(u, v).y}`;
    // The gap between the bent copper tips is the spark gap. Neither
    // the foil nor the carrier connects the tips across that gap.
    const level = sign < 0 ? 0.016 : 0.006;
    const bend =
      sign < 0
        ? `C${point(0.684, 0.561)} ${point(0.66, 0.485)} ${point(0.48, 0.535)}
         C${point(0.351, 0.624)} ${point(0.33, 0.674)} ${point(0.08, 0.57)}
         L${point(0.035, 0.697)}`
        : `C${point(0.718, 0.583)} ${point(0.596, 0.601)} ${point(0.444, 0.562)}
         Q${point(0.263, 0.534)} ${point(0.224, 0.581)}`;
    p.path(
      `M${end.x},${end.y} Q${point(0.041, 0.024)} ${point(0.061, -0.012)}
      L${point(0.501, -0.012)} L${point(0.666, level)}
      Q${point(0.705, 0.206)} ${point(0.7, 0.382)} ${bend}
      L${x + w * 0.074},${y - h * 0.848}`,
      line * 1.76
    );
    clip(p, pin(0.682, 0.1), Math.PI / 2 + sign * 0.19, h * 0.116, w * 0.033);
    if (sign < 0) {
      clip(p, pin(0.154, 0.606), 0.21, w * 0.079, h * 0.041);
      clip(p, pin(0.044, 0.69), -1.12, w * 0.091, h * 0.043);
    } else clip(p, pin(0.114, 0.737), 0.79, w * 0.084, h * 0.043);
  }
}

export function drawExtra(c: ExtraComponent, p: CircuitPainter) {
  if (c.kind === "transistor") return transistor(c, p);
  if (c.from === c.to) throw new RangeError(c.id + " needs distinct terminals");
  const a = p.node(c.from),
    b = p.node(c.to);
  const {x, y} = midpoint(a, b);
  if (c.kind === "indicatorLed") {
    const length = distance(a, b),
      t = c.thickness ?? 8;
    if (!length) throw new RangeError("LED terminals must be separated");
    const dx = (b.x - a.x) / length,
      dy = (b.y - a.y) / length;
    const point = (u: number, v: number) => `${x + u * dx - v * dy},${y + u * dy + v * dx}`;
    const r = length / 2,
      h = t / 2;
    p.path(
      `M${point(-r + h, -h)} L${point(r - h, -h)}
      Q${point(r, -h)} ${point(r, 0)} Q${point(r, h)} ${point(r - h, h)}
      L${point(-r + h, h)} Q${point(-r, h)} ${point(-r, 0)} Q${point(-r, -h)} ${point(-r + h, -h)}Z`,
      p.strokeWidth * 0.85,
      "#eee"
    );
    p.path(
      `M${point(-r, 0)} L${point(-r * 0.36, 0)} L${point(-r * 0.36, h * 0.37)}
      L${point(0, 0)} L${point(-r * 0.36, -h * 0.37)} L${point(-r * 0.36, 0)}
      M${point(0.04 * r, h * 0.37)} L${point(0.04 * r, -h * 0.37)}
      M${point(0, 0)} L${point(r * 0.68, 0)}`,
      p.strokeWidth * 1.34,
      "#444"
    );
    p.circle(x, y, t * 0.13, 0, "#111");
    return;
  }
  const {width: w, height: h} = c;
  switch (c.kind) {
    case "oscilloscope":
      oscilloscope(p, x - w * 0.68, y - h * 0.9, w, h);
      for (const pin of [a, b]) p.circle(pin.x, pin.y, w * 0.02, 0.8, "#555");
      break;
    case "concealed": {
      const cy = y + (c.offset ?? 0);
      p.marks.push({
        type: "rect",
        encode: {
          update: {
            x: {value: x - w},
            y: {value: cy - h / 2},
            width: {value: w},
            height: {value: h},
            fill: {value: "white"},
            stroke: {value: "black"},
            strokeWidth: {value: p.strokeWidth},
            strokeDash: {value: [6, 3]}
          }
        }
      });
      p.text(x - w / 2, cy, c.text, {fontSize: c.fontSize ?? 26, font: "kice:serif"},c);
      break;
    }
    case "ledModule":
      ledModule(p, x - w / 2, y - h, w, h);
      for (const pin of [a, b]) p.rect(pin.x - 3, pin.y, 6, h, p.strokeWidth, "#eee");
      break;
    case "piezoIgniter":
      piezo(p, a, b, w, h);
      break;
    case "loopAntenna": {
      const endpoint = (u: number, v: number) => `${x + w * u},${y - h * v}`;
      const arc = `M${a.x},${a.y} C${endpoint(0.363, 0.06)} ${endpoint(0.029, 0.11)} ${endpoint(-0.015, 0.25)}
        A${w * 0.503},${h * 0.42} -27.7 1,1 ${endpoint(0.052, 0.277)}
        C${endpoint(0.021, 0.134)} ${endpoint(0.446, 0.065)} ${b.x},${b.y}`;
      p.path(arc, p.strokeWidth * 1.87);
      clip(p, a, -0.31, w * 0.25, h * 0.076);
      clip(p, b, -0.48, w * 0.24, h * 0.072);
      break;
    }
  }
}
